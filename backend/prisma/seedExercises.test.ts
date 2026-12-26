import { MuscleGroup } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  exercise: { findMany: vi.fn(), createMany: vi.fn(), updateMany: vi.fn() },
}));
vi.mock("../src/config/database.js", () => ({ default: prismaMock }));
// The hard-coded list is the fallback for a missing snapshot file.
vi.mock("./builtinSnapshot.js", async (orig) => ({ ...(await orig<object>()), loadBuiltinSnapshot: () => null }));

import { exercises, seedExercises } from "./seedExercises.js";

describe("built-in exercise seed data", () => {
  it("has unique names", () => {
    const names = exercises.map((e) => e.name);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  it("uses only valid muscle groups and has a description", () => {
    const valid = new Set<string>(Object.values(MuscleGroup));
    for (const e of exercises) {
      expect(e.muscleGroups.length, e.name).toBeGreaterThan(0);
      for (const g of e.muscleGroups) expect(valid.has(g), `${e.name}: ${g}`).toBe(true);
      expect(e.description.trim().length, e.name).toBeGreaterThan(0);
    }
  });

  it("contains the High row machine exercise as a global exercise", () => {
    const e = exercises.find((x) => x.name === "High row na maszynie");
    expect(e).toBeDefined();
    expect(e?.creatorUserId).toBeNull();
    expect(e?.muscleGroups).toContain("LATS");
  });
});

describe("seedExercises idempotency", () => {
  beforeEach(() => {
    prismaMock.exercise.findMany.mockReset();
    prismaMock.exercise.createMany.mockReset();
    prismaMock.exercise.updateMany.mockReset();
    prismaMock.exercise.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.exercise.createMany.mockImplementation(async ({ data }: { data: unknown[] }) => ({
      count: data.length,
    }));
  });

  it("creates only the exercises whose name is missing", async () => {
    prismaMock.exercise.findMany.mockResolvedValue(
      exercises.filter((e) => e.name !== "High row na maszynie").map((e) => ({ name: e.name })),
    );
    await seedExercises();
    const data = prismaMock.exercise.createMany.mock.calls[0]![0].data as { name: string }[];
    expect(data.map((d) => d.name)).toEqual(["High row na maszynie"]);
  });

  it("creates nothing on a second run", async () => {
    prismaMock.exercise.findMany.mockResolvedValue(exercises.map((e) => ({ name: e.name })));
    await seedExercises();
    expect(prismaMock.exercise.createMany).not.toHaveBeenCalled();
  });
});

describe("seedExercises equipment (#304)", () => {
  beforeEach(() => {
    prismaMock.exercise.findMany.mockReset();
    prismaMock.exercise.createMany.mockReset();
    prismaMock.exercise.updateMany.mockReset();
    prismaMock.exercise.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.exercise.createMany.mockImplementation(async ({ data }: { data: unknown[] }) => ({ count: data.length }));
  });

  it("creates built-ins with their equipment", async () => {
    prismaMock.exercise.findMany.mockResolvedValue([]);
    await seedExercises();
    const data = prismaMock.exercise.createMany.mock.calls[0]![0].data as { name: string; equipment: string | null }[];
    expect(data.find((d) => d.name === "Hack squats")?.equipment).toBe("PLATE_LOADED");
    expect(data.find((d) => d.name === "Glute bridge")?.equipment).toBeNull();
  });

  it("only fills built-ins whose equipment is NULL, never user exercises", async () => {
    prismaMock.exercise.findMany.mockResolvedValue(exercises.map((e) => ({ name: e.name })));
    await seedExercises();
    const calls = prismaMock.exercise.updateMany.mock.calls.map((c) => c[0]);
    expect(calls.length).toBeGreaterThan(50);
    for (const c of calls) {
      expect(c.where.equipment).toBeNull();
      expect(c.where.OR).toEqual([{ creatorUserId: null }, { creatorUserId: "1" }]);
    }
  });
});
