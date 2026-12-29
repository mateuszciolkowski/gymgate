import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { describe, expect, it } from "vitest";
import { loadBuiltinSnapshot, parseSnapshot, serializeSnapshot, snapshotFromRows, type ExerciseRow } from "./builtinSnapshot.js";

const row = (over: Partial<ExerciseRow>): ExerciseRow => ({
  id: "b", name: "B", muscleGroups: ["TRICEPS", "CHEST"], primaryMuscleGroups: ["CHEST"], muscles: ["UPPER_CHEST", "MID_CHEST"],
  primaryMuscles: ["MID_CHEST"], equipment: "CABLE", familyId: "fam", compound: true, description: "d", creatorUserId: "1",
  photos: [{ id: "p2", photoStage: "END", photoUrl: "u2" }, { id: "p1", photoStage: "START", photoUrl: "u1" }],
  createdAt: new Date(), updatedAt: new Date(), ...over,
});

describe("snapshotFromRows", () => {
  it("keeps only built-ins, sorts rows, arrays and photos, drops timestamps", () => {
    const out = snapshotFromRows([row({ id: "b" }), row({ id: "a", creatorUserId: null, equipment: undefined as never }), row({ id: "u", creatorUserId: "user-7" })]);
    expect(out.map((e) => e.id)).toEqual(["a", "b"]);
    expect(out[1]!.muscleGroups).toEqual(["CHEST", "TRICEPS"]);
    expect(out[1]!.photos.map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(out[0]!.equipment).toBeNull();
    expect(Object.keys(out[0]!)).not.toContain("createdAt");
  });

  it("is deterministic regardless of input order", () => {
    const a = serializeSnapshot(snapshotFromRows([row({ id: "a" }), row({ id: "b" })]));
    const b = serializeSnapshot(snapshotFromRows([row({ id: "b" }), row({ id: "a" })]));
    expect(a).toBe(b);
    expect(a.endsWith("\n")).toBe(true);
  });
});

describe("parseSnapshot / loadBuiltinSnapshot", () => {
  it("round-trips", () => {
    const entries = snapshotFromRows([row({ id: "a" })]);
    expect(parseSnapshot(serializeSnapshot(entries))).toEqual(entries);
  });
  it("rejects duplicates, non built-ins and non arrays", () => {
    const e = snapshotFromRows([row({ id: "a" })])[0]!;
    expect(() => parseSnapshot(JSON.stringify([e, e]))).toThrow(/duplicate/);
    expect(() => parseSnapshot(JSON.stringify([{ ...e, creatorUserId: "x" }]))).toThrow(/not a built-in/);
    expect(() => parseSnapshot("{}")).toThrow(/array/);
  });
  it("drops keys outside the whitelist and rejects a missing or malformed photos list", () => {
    const e = snapshotFromRows([row({ id: "a" })])[0]!;
    const [parsed] = parseSnapshot(JSON.stringify([{ ...e, workoutItems: { deleteMany: {} } }]));
    expect(Object.keys(parsed!)).not.toContain("workoutItems");
    const { photos: _photos, ...noPhotos } = e;
    expect(() => parseSnapshot(JSON.stringify([noPhotos]))).toThrow(/invalid entry/);
    expect(() => parseSnapshot(JSON.stringify([{ ...e, photos: [{ id: 1 }] }]))).toThrow(/invalid entry/);
  });
  it("returns null when the file does not exist", () => {
    expect(loadBuiltinSnapshot(path.join(os.tmpdir(), "nope-builtin.json"))).toBeNull();
  });
  it("marks exactly the exercises that are timed by default (ADR 128)", () => {
    expect(loadBuiltinSnapshot()!.filter((e) => e.timed).map((e) => e.name).sort()).toEqual([
      "Deska (plank)", "Deska bokiem (side plank)", "Krzesełko przy ścianie (wall sit)", "Spacer farmera", "Superman", "Zwis na drążku (dead hang)",
      "Łódka na plecach (hollow hold)",
    ]);
  });
  it("reads an existing file", () => {
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "snap-")), "s.json");
    fs.writeFileSync(f, serializeSnapshot(snapshotFromRows([row({ id: "a" })])));
    expect(loadBuiltinSnapshot(f)).toHaveLength(1);
  });
});
