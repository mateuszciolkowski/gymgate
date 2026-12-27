import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, repo } = vi.hoisted(() => ({
  prismaMock: {
    exercise: { findMany: vi.fn() },
    workoutPlan: { findMany: vi.fn(), delete: vi.fn(), deleteMany: vi.fn() },
  },
  repo: { create: vi.fn(), update: vi.fn(), startNewVersion: vi.fn() },
}));
vi.mock("../src/config/database.js", () => ({ default: prismaMock }));
vi.mock("../src/modules/plan/plan.repository.js", () => ({ PlanRepository: class { constructor() { return repo; } } }));

import { loadBuiltinSnapshot } from "./builtinSnapshot.js";
import { builtinDays, planPrograms, seedWorkoutPlans } from "./seedWorkoutPlans.js";

describe("seedWorkoutPlans", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const names = [...new Set(builtinDays.flatMap((d) => d.exercises))];
    prismaMock.exercise.findMany.mockResolvedValue(names.map((name) => ({ id: name, name })));
    prismaMock.workoutPlan.findMany.mockResolvedValue([]);
  });

  it("has three plans for men and three for women, their variants named by their days (ADR 113), and no repeated exercise in a day", () => {
    const base = planPrograms.filter((p) => !/ \d dni$/.test(p.name));
    expect(base.map((p) => p.audience).sort()).toEqual(["FEMALE", "FEMALE", "FEMALE", "MALE", "MALE", "MALE"]);
    for (const v of planPrograms.filter((p) => !base.includes(p))) {
      expect(v.name).toMatch(new RegExp(` ${v.days.length} dni$`));
      expect(base.find((b) => b.name === v.name.replace(/ \d dni$/, ""))?.audience, v.name).toBe(v.audience);
    }
    expect(new Set(builtinDays.map((d) => d.name)).size).toBe(builtinDays.length);
    for (const d of builtinDays) expect(new Set(d.exercises).size, d.name).toBe(d.exercises.length);
  });

  it("uses only exercises of the committed catalogue", () => {
    const catalogue = new Set(loadBuiltinSnapshot()!.map((e) => e.name));
    expect(builtinDays.flatMap((d) => d.exercises).filter((n) => !catalogue.has(n))).toEqual([]);
  });

  it("creates every day in its plan, with the programId of the migration (ADR 065) and the starter names of installed apps", async () => {
    await seedWorkoutPlans();
    const rows = repo.create.mock.calls.map(([d]) => d);
    expect(rows).toHaveLength(builtinDays.length);
    const women = rows.filter((d) => d.programName === "FBW Kobieta");
    expect(women.map((d) => [d.name, d.dayName, d.dayOrder, d.audience])).toEqual([
      ["FBW Kobieta - Trening A", "Trening A", 0, "FEMALE"],
      ["FBW Kobieta - Trening B", "Trening B", 1, "FEMALE"],
      ["FBW Kobieta - Trening C", "Trening C", 2, "FEMALE"],
    ]);
    // Prefix of md5('gymgate-builtin-program:FBW Kobieta')::uuid, as in the shared database.
    expect(women.every((d) => d.programId.startsWith("f82ec937-"))).toBe(true);
    expect(rows.find((d) => d.name === "FBW Mężczyzna - Trening A")!.programId).toMatch(/^6c5d48b3-/);
  });

  it("never deletes or changes a plan that is there, also one it does not know", async () => {
    prismaMock.workoutPlan.findMany.mockResolvedValue([{ name: "Stary gotowy plan" }, ...builtinDays.map((d) => ({ name: d.name }))]);
    await seedWorkoutPlans();
    for (const m of [repo.create, repo.update, repo.startNewVersion, prismaMock.workoutPlan.delete, prismaMock.workoutPlan.deleteMany]) {
      expect(m).not.toHaveBeenCalled();
    }
  });
});
