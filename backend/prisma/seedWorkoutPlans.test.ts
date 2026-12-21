import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, repo } = vi.hoisted(() => ({
  prismaMock: {
    exercise: { findMany: vi.fn() },
    workoutPlan: { findMany: vi.fn(), delete: vi.fn() },
  },
  repo: { create: vi.fn(), update: vi.fn(), startNewVersion: vi.fn() },
}));
vi.mock("../src/config/database.js", () => ({ default: prismaMock }));
vi.mock("../src/modules/plan/plan.repository.js", () => ({ PlanRepository: class { constructor() { return repo; } } }));

import { builtinDay, planDefinitions, seedWorkoutPlans } from "./seedWorkoutPlans.js";

describe("seedWorkoutPlans", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const names = [...new Set(planDefinitions.flatMap((p) => p.versions.flat()))];
    prismaMock.exercise.findMany.mockResolvedValue(names.map((name) => ({ id: name, name, creatorUserId: null })));
    prismaMock.workoutPlan.findMany.mockResolvedValue([]);
    repo.create.mockImplementation(async (d: { name: string }) => ({ id: d.name }));
  });

  it("tags each built-in plan with its audience by name (ADR 058)", async () => {
    await seedWorkoutPlans();
    const audience = Object.fromEntries(repo.create.mock.calls.map(([d]) => [d.name, d.audience]));
    expect(audience["FBW Mężczyzna - Trening A"]).toBe("MALE");
    expect(audience["FBW Kobieta - Trening A"]).toBe("FEMALE");
  });

  it("groups FBW plans into two plans with days A/B/C, same programId as the migration (ADR 065)", async () => {
    await seedWorkoutPlans();
    const rows = repo.create.mock.calls.map(([d]) => d);
    const women = rows.filter((d) => d.programName === "FBW Kobieta");
    expect(women.map((d) => [d.dayName, d.dayOrder])).toEqual([["Trening A", 0], ["Trening B", 1], ["Trening C", 2]]);
    expect(new Set(women.map((d) => d.programId)).size).toBe(1);
    // md5('gymgate-builtin-program:FBW Kobieta')::uuid, as in migration 20261220150000_add_plan_days
    expect(builtinDay("FBW Kobieta - Trening B").programId).toBe(women[0].programId);
    expect(rows.find((d) => d.programName === "FBW Mężczyzna")!.programId).not.toBe(women[0].programId);
    expect(builtinDay("Mój plan")).toEqual({});
  });

  it("starts a new version before each later version, so a fresh plan has versions 1..N", async () => {
    const plan = planDefinitions.find((p) => p.versions.length > 1)!;
    await seedWorkoutPlans();

    const calls = repo.startNewVersion.mock.calls.filter(([id]) => id === plan.name);
    const updates = repo.update.mock.calls.filter(([id]) => id === plan.name);
    expect(calls).toHaveLength(plan.versions.length - 1);
    expect(updates).toHaveLength(plan.versions.length - 1);
    // Each update lands on the version just started.
    for (let i = 0; i < updates.length; i++) {
      const started = repo.startNewVersion.mock.invocationCallOrder[repo.startNewVersion.mock.calls.indexOf(calls[i]!)]!;
      const updated = repo.update.mock.invocationCallOrder[repo.update.mock.calls.indexOf(updates[i]!)]!;
      expect(started).toBeLessThan(updated);
    }
  });
});
