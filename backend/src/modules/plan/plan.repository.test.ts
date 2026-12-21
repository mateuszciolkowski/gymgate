import { beforeEach, describe, expect, it, vi } from "vitest";

const { transactionMock } = vi.hoisted(() => ({ transactionMock: vi.fn() }));

vi.mock("../../config/database.js", () => ({
  default: { $transaction: transactionMock },
}));

import { PlanRepository } from "./plan.repository.js";

const planRow = (exerciseIds: string[], name = "Push") => ({
  id: "p1",
  name,
  shortName: null,
  isPublic: false,
  creatorUserId: "u1",
  updatedAt: new Date("2026-01-01"),
  currentVersion: 1,
  favoritedBy: [],
  items: exerciseIds.map((id, i) => ({ exerciseId: id, orderInPlan: i, exercise: { name: `n-${id}` } })),
});

function makeTx(opts: { before?: ReturnType<typeof planRow>; after: ReturnType<typeof planRow>; latest?: unknown }) {
  return {
    workoutPlan: {
      create: vi.fn().mockResolvedValue(opts.after),
      findUniqueOrThrow: vi.fn().mockResolvedValue(opts.before),
      update: vi.fn().mockResolvedValue(opts.after),
    },
    workoutPlanItem: { deleteMany: vi.fn(), createMany: vi.fn(), update: vi.fn() },
    workoutPlanVersion: {
      create: vi.fn(),
      upsert: vi.fn(),
      // No stored row: an edit has nothing to log against (ADR 069).
      findUnique: vi.fn().mockResolvedValue(null),
    },
  };
}

describe("PlanRepository version writes", () => {
  const repo = new PlanRepository();

  beforeEach(() => vi.clearAllMocks());

  const run = (tx: ReturnType<typeof makeTx>) =>
    transactionMock.mockImplementation(async (cb: (t: unknown) => unknown) => cb(tx));

  it("create writes v1 with the exercise snapshot", async () => {
    const tx = makeTx({ after: planRow(["a"]) });
    run(tx);

    await repo.create({ name: "Push", creatorUserId: "u1", isPublic: false, exerciseIds: ["a"] });

    expect(tx.workoutPlanVersion.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ planId: "p1", version: 1, exercises: [{ exerciseId: "a", name: "n-a" }] }),
    });
  });

  it("a normal edit corrects the row of the current version and never adds a version", async () => {
    const tx = makeTx({ before: planRow(["a"]), after: { ...planRow(["a", "b"]), currentVersion: 3 } });
    run(tx);

    await repo.update("p1", { exerciseIds: ["a", "b"] }, "u1");

    expect(tx.workoutPlanVersion.create).not.toHaveBeenCalled();
    expect(tx.workoutPlanVersion.upsert).toHaveBeenCalledTimes(1);
    const arg = tx.workoutPlanVersion.upsert.mock.calls[0]![0];
    expect(arg.where).toEqual({ planId_version: { planId: "p1", version: 3 } });
    expect(arg.create).toMatchObject({ planId: "p1", version: 3 });
    expect(arg.update.exercises).toEqual([
      { exerciseId: "a", name: "n-a" },
      { exerciseId: "b", name: "n-b" },
    ]);
  });

  it("startNewVersion bumps currentVersion and writes the new version's snapshot", async () => {
    const tx = makeTx({ before: planRow(["a"]), after: { ...planRow(["a", "b"]), currentVersion: 2 } });
    run(tx);

    const plan = await repo.startNewVersion("p1", "u1");

    expect(tx.workoutPlan.update.mock.calls[0]![0].data).toEqual({ currentVersion: { increment: 1 } });
    // the present version keeps a row (created when missing) before moving on
    expect(tx.workoutPlanVersion.upsert.mock.calls[0]![0]).toMatchObject({ where: { planId_version: { planId: "p1", version: 1 } }, update: {} });
    expect(tx.workoutPlanVersion.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ planId: "p1", version: 2, exercises: [{ exerciseId: "a", name: "n-a" }, { exerciseId: "b", name: "n-b" }] }),
    });
    expect(plan.currentVersion).toBe(2);
  });
});

describe("PlanRepository alternatives (#295)", () => {
  const repo = new PlanRepository();
  beforeEach(() => vi.clearAllMocks());
  const withAlternatives = () => {
    const row = planRow(["a", "b"]);
    return { ...row, items: row.items.map((i, n) => ({ ...i, id: `i${n}`, alternativeExerciseIds: i.exerciseId === "a" ? ["x"] : [], supersetGroup: i.exerciseId === "a" ? "g" : null })) };
  };

  it("an update without alternatives keeps those of the exercises that stay (older app builds)", async () => {
    const tx = makeTx({ before: withAlternatives() as never, after: planRow(["b", "a", "c"]) });
    transactionMock.mockImplementation(async (cb: (t: unknown) => unknown) => cb(tx));

    await repo.update("p1", { exerciseIds: ["b", "a", "c"] }, "u1");

    expect(tx.workoutPlanItem.createMany).toHaveBeenCalledWith({
      data: [
        { planId: "p1", exerciseId: "b", orderInPlan: 0, alternativeExerciseIds: [], supersetGroup: null },
        { planId: "p1", exerciseId: "a", orderInPlan: 1, alternativeExerciseIds: ["x"], supersetGroup: "g" },
        { planId: "p1", exerciseId: "c", orderInPlan: 2, alternativeExerciseIds: [], supersetGroup: null },
      ],
    });
  });

  it("alternatives alone rewrite each item's list in place", async () => {
    const tx = makeTx({ before: withAlternatives() as never, after: planRow(["a", "b"]) });
    transactionMock.mockImplementation(async (cb: (t: unknown) => unknown) => cb(tx));

    await repo.update("p1", { alternatives: { b: ["y", "z"] } }, "u1");

    expect(tx.workoutPlanItem.deleteMany).not.toHaveBeenCalled();
    expect(tx.workoutPlanItem.update).toHaveBeenCalledWith({ where: { id: "i0" }, data: { alternativeExerciseIds: [], supersetGroup: "g" } });
    expect(tx.workoutPlanItem.update).toHaveBeenCalledWith({ where: { id: "i1" }, data: { alternativeExerciseIds: ["y", "z"], supersetGroup: null } });
  });
});
