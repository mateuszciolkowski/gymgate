import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  exercise: { findMany: vi.fn(), createMany: vi.fn(), updateMany: vi.fn(), create: vi.fn(), update: vi.fn() },
  exercisePhoto: { upsert: vi.fn() },
}));
const snap = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("../src/config/database.js", () => ({ default: prismaMock }));
vi.mock("./builtinSnapshot.js", async (orig) => ({ ...(await orig<object>()), loadBuiltinSnapshot: () => snap.value }));

import { seedExercises } from "./seedExercises.js";

const entry = (id: string, over: object = {}) => ({
  id, name: `N${id}`, muscleGroups: ["CHEST"], primaryMuscleGroups: ["CHEST"], muscles: ["MID_CHEST"], primaryMuscles: ["MID_CHEST"],
  equipment: "CABLE", familyId: null, compound: true, description: "d", creatorUserId: "1",
  photos: [{ id: `${id}-p`, photoStage: "START", photoUrl: "u" }], ...over,
});

describe("seedExercises with a snapshot (#365)", () => {
  beforeEach(() => {
    for (const m of [...Object.values(prismaMock.exercise), prismaMock.exercisePhoto.upsert]) m.mockReset();
  });

  it("falls back to the hard-coded list without a snapshot", async () => {
    snap.value = null;
    prismaMock.exercise.findMany.mockResolvedValue([]);
    prismaMock.exercise.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.exercise.createMany.mockResolvedValue({ count: 1 });
    await seedExercises();
    expect(prismaMock.exercise.createMany).toHaveBeenCalled();
    expect(prismaMock.exercise.create).not.toHaveBeenCalled();
  });

  it("creates missing built-ins with their photos", async () => {
    snap.value = [entry("a")];
    prismaMock.exercise.findMany.mockResolvedValue([]);
    await seedExercises();
    expect(prismaMock.exercise.create).toHaveBeenCalledTimes(1);
    expect(prismaMock.exercise.create.mock.calls[0]![0].data).not.toHaveProperty("photos");
    expect(prismaMock.exercisePhoto.upsert).toHaveBeenCalledTimes(1);
    expect(prismaMock.exercise.createMany).not.toHaveBeenCalled();
  });

  it("writes nothing on a second run (unchanged rows and photos)", async () => {
    const e = entry("a");
    snap.value = [e];
    prismaMock.exercise.findMany.mockResolvedValue([e]);
    await seedExercises();
    expect(prismaMock.exercise.create).not.toHaveBeenCalled();
    expect(prismaMock.exercise.update).not.toHaveBeenCalled();
    expect(prismaMock.exercisePhoto.upsert).not.toHaveBeenCalled();
  });

  it("updates a changed built-in by id, without creator or id in data", async () => {
    snap.value = [entry("a", { name: "Nowa nazwa" })];
    prismaMock.exercise.findMany.mockResolvedValue([entry("a")]);
    await seedExercises();
    const call = prismaMock.exercise.update.mock.calls[0]![0];
    expect(call.where).toEqual({ id: "a" });
    expect(call.data).toMatchObject({ name: "Nowa nazwa" });
    expect(call.data).not.toHaveProperty("creatorUserId");
  });

  it("never touches an exercise owned by a user", async () => {
    snap.value = [entry("a", { name: "X" })];
    prismaMock.exercise.findMany.mockResolvedValue([entry("a", { creatorUserId: "user-9" })]);
    await seedExercises();
    expect(prismaMock.exercise.update).not.toHaveBeenCalled();
    expect(prismaMock.exercise.create).not.toHaveBeenCalled();
    expect(prismaMock.exercisePhoto.upsert).not.toHaveBeenCalled();
  });
});
