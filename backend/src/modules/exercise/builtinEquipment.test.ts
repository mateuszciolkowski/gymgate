import { Equipment } from "@prisma/client";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { exercises } from "../../../prisma/seedExercises.js";
import { loadBuiltinSnapshot } from "../../../prisma/builtinSnapshot.js";
import { OLD_NAMES } from "../../../scripts/rename-builtin-exercises.js";
import { builtinEquipmentForName, NAME_OVERRIDES } from "./builtinEquipment.js";

const migration = readFileSync(
  new URL("../../../prisma/migrations/20261218140000_fill_builtin_exercise_equipment/migration.sql", import.meta.url),
  "utf8",
);

describe("builtinEquipmentForName rules", () => {
  it.each([
    ["Wyciskanie sztangi na ławce płaskiej", "FREE_WEIGHT"],
    ["Rozpiętki hantlami na ławce skośnej", "FREE_WEIGHT"],
    ["Wyciskanie na maszynie", "MACHINE"],
    ["Ściąganie na maszynie (lat pulldown)", "MACHINE"], // "maszyn" before "pulldown"
    ["Krzyżowanie linek wyciągu", "CABLE"],
    ["Unoszenie na linie bokiem", "CABLE"],
    ["Hack squats", "PLATE_LOADED"],
    ["Wypychanie nóg na suwnicy", "PLATE_LOADED"],
    ["Przysiad Smith", "PLATE_LOADED"],
    ["Smith machine bulgarian split squat", "PLATE_LOADED"], // Smith beats "machine"
    ["Podciąganie na drążku nachwytem", "BODYWEIGHT"],
    ["Pompki klasyczne", "BODYWEIGHT"],
    ["Dipy na poręczach", "BODYWEIGHT"],
    ["Zakrok kettlebell", "FREE_WEIGHT"],
  ] as const)("%s -> %s", (name, kind) => {
    expect(builtinEquipmentForName(name)).toBe(kind);
  });

  it("returns null for an unknown name", () => {
    expect(builtinEquipmentForName("Coś zupełnie innego")).toBeNull();
  });

  it("uses an override, including a deliberate null", () => {
    expect(builtinEquipmentForName("Martwy ciąg klasyczny")).toBe("FREE_WEIGHT");
    expect(builtinEquipmentForName("Glute bridge")).toBeNull();
  });
});

describe("built-in catalogue", () => {
  it("leaves only the documented ambiguous exercises without equipment", () => {
    const unset = exercises.filter((e) => builtinEquipmentForName(e.name) === null).map((e) => e.name);
    expect(unset).toEqual(["Glute bridge"]);
  });

  it("uses valid Equipment values and names that exist in the seed", () => {
    const valid = new Set<string>(Object.values(Equipment));
    const names = new Set(exercises.map((e) => e.name));
    for (const [n, k] of Object.entries(NAME_OVERRIDES)) {
      expect(names.has(n), n).toBe(true);
      if (k) expect(valid.has(k)).toBe(true);
    }
  });

  it("the snapshot the seed uses has a kind for every exercise (#365)", () => {
    const snapshot = loadBuiltinSnapshot();
    expect(snapshot?.length).toBeGreaterThan(0);
    const valid = new Set<string>(Object.values(Equipment));
    expect(snapshot!.filter((e) => !valid.has(e.equipment as string)).map((e) => e.name)).toEqual([]);
  });

  it("pins the kind of representative exercises", () => {
    const by = (n: string) => builtinEquipmentForName(n);
    expect(by("Wiosłowanie na maszynie")).toBe("PLATE_LOADED");
    expect(by("Wypychanie łydek na suwnicy")).toBe("PLATE_LOADED");
    expect(by("Uginanie nóg leżąc")).toBe("MACHINE");
    expect(by("Face pulls")).toBe("CABLE");
    expect(by("Unoszenie nóg w zwisie")).toBe("BODYWEIGHT");
  });
});

describe("migration fill_builtin_exercise_equipment", () => {
  const pairs = (sql: string) => [...sql.matchAll(/\('((?:[^']|'')*)', '([A-Z_]+)'\)/g)].map((m) => [m[1]!.replace(/''/g, "'"), m[2]!]);

  it("matches the module by name; the rows by id are valid kinds", () => {
    const isId = (key: string) => /^[0-9a-f-]{36}$/.test(key);
    const all = pairs(migration);
    const valid = new Set<string>(Object.values(Equipment));
    for (const [id, kind] of all.filter(([key]) => isId(key!))) expect(valid.has(kind!), id).toBe(true);
    // An applied migration keeps the names it was written with; five got Polish ones later (ADR 131).
    const newName = new Map(loadBuiltinSnapshot()!.map((e) => [OLD_NAMES[e.id], e.name]));
    const got = new Map(all.filter(([key]) => !isId(key!)).map(([name, kind]) => [newName.get(name!) ?? name!, kind!]));
    for (const e of exercises) {
      const kind = builtinEquipmentForName(e.name);
      if (kind) expect(got.get(e.name), e.name).toBe(kind);
      else expect(got.has(e.name), e.name).toBe(false);
    }
    expect(got.size).toBe(exercises.filter((e) => builtinEquipmentForName(e.name)).length);
  });

  it("only fills NULL equipment of built-in rows and keeps a backup", () => {
    expect(migration).toContain('CREATE TABLE IF NOT EXISTS "_backup_304_equipment"');
    const updates = migration.split(/^UPDATE /m).slice(1);
    expect(updates).toHaveLength(2);
    for (const u of updates) {
      expect(u).toContain('e."equipment" IS NULL');
      expect(u).toContain('(e."creatorUserId" IS NULL OR e."creatorUserId" = \'1\')');
    }
    expect(migration.replace(/^--.*$/gm, "")).not.toMatch(/\b(DELETE|DROP|TRUNCATE|ALTER)\b/);
  });
});
