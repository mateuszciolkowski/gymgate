import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** The PWA downloads only the workouts that differ from its copy (#585, ADR 150). */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
let user: User;
let exerciseId: string;
const ask = async (known: Record<string, string>, u: User = user) =>
  (await request(app).post("/api/sync/workouts").set({ Authorization: `Bearer ${tokenFor(u)}` }).send({ known })).body.data as { ids: string[]; changed: Array<{ id: string; serverVersion: string }> };
const workout = (day: string) =>
  prisma.workout.create({
    data: { userId: user.id, status: "COMPLETED", workoutDate: new Date(day), items: { create: { exerciseId, orderInWorkout: 1, sets: { create: { setNumber: 1, weight: 50, repetitions: 8 } } } } },
    include: { items: { include: { sets: true } } },
  });

beforeEach(async () => {
  await resetDb();
  user = await createTestUser();
  exerciseId = (await createTestExercise(null, "Przysiad")).id;
});

describe("POST /api/sync/workouts", () => {
  it("sends everything once, then only what changed, was added or is gone", async () => {
    const [old, recent] = [await workout("2026-12-01"), await workout("2026-12-20")];
    const first = await ask({});
    expect(first.ids).toEqual([recent.id, old.id]);
    const full = (await request(app).get("/api/workouts").set({ Authorization: `Bearer ${tokenFor(user)}` })).body.data;
    expect(first.changed.map(({ serverVersion: _v, ...w }) => w)).toEqual(full);

    const known = Object.fromEntries(first.changed.map((w) => [w.id, w.serverVersion]));
    expect(await ask(known)).toEqual({ ids: first.ids, changed: [] });

    await prisma.workoutSet.update({ where: { id: old.items[0]!.sets[0]!.id }, data: { repetitions: 9 } });
    expect((await ask(known)).changed.map((w) => w.id)).toEqual([old.id]);

    await prisma.workout.delete({ where: { id: old.id } });
    expect(await ask(known)).toEqual({ ids: [recent.id], changed: [] });

    await prisma.exercise.update({ where: { id: exerciseId }, data: { name: "Przysiad ze sztangą" } });
    expect((await ask(known)).changed.map((w) => w.id)).toEqual([recent.id]);
  });

  it("never shows another person's workouts", async () => {
    const mine = await workout("2026-12-01");
    expect(await ask({ [mine.id]: "x" }, await createTestUser())).toEqual({ ids: [], changed: [] });
  });
});
