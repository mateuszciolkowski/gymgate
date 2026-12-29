import { randomUUID as uuid } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";
import { rebuildExerciseStatsFromCompletedWorkouts } from "./workout.service.js";

/** Timed exercises (#591, ADR 128): a set holds repetitions or seconds, the measure is the exercise's or the person's. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
let user: User;
let exerciseId: string;
let itemId: string;

const call = (method: "get" | "post" | "patch", path: string, body?: object, u: User = user) =>
  request(app)[method](path).set({ Authorization: `Bearer ${tokenFor(u)}` }).send(body);
const push = async (fields: object, at = new Date()) =>
  (await call("post", "/api/sync/push", { deviceId: "d", ops: [{ opId: uuid(), at: at.toISOString(), ...fields }] })).body.data.results[0];
const pull = async (cursor?: string) => (await call("get", `/api/sync/pull${cursor ? `?cursor=${cursor}` : ""}`)).body.data;
const stored = (id: string) => prisma.workoutSet.findUniqueOrThrow({ where: { id } });

beforeEach(async () => {
  await resetDb();
  user = await createTestUser();
  exerciseId = (await createTestExercise(null, "Plank")).id;
  const workout = await prisma.workout.create({
    data: { userId: user.id, status: "COMPLETED", workoutDate: new Date("2026-12-20"), items: { create: { exerciseId, orderInWorkout: 1 } } },
    include: { items: true },
  });
  itemId = workout.items[0]!.id;
});

describe("a timed set", () => {
  const add = (body: object) => call("post", `/api/workouts/items/${itemId}/sets`, body);

  it("saved by the PWA holds seconds and no repetitions, and reaches the app", async () => {
    const { cursor } = await pull();
    const res = await add({ weight: 0, repetitions: 0, durationSeconds: 45 });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ repetitions: 0, durationSeconds: 45 });
    expect((await pull(cursor)).upserts.workoutSets).toMatchObject([{ repetitions: 0, durationSeconds: 45 }]);
  });

  it("needs a time when it has no repetitions, over REST and sync alike", async () => {
    expect((await add({ weight: 0, repetitions: 0 })).status).toBe(400);
    expect((await add({ weight: 0, repetitions: 0, durationSeconds: 0 })).status).toBe(400);
    const op = { type: "set.add", id: uuid(), itemId, setNumber: 1, weight: "20", repetitions: 0 };
    expect(await push(op)).toMatchObject({ status: "rejected", code: "validation" });
    expect(await push({ ...op, durationSeconds: 60 })).toMatchObject({ status: "applied" });
    expect(await stored(op.id)).toMatchObject({ repetitions: 0, durationSeconds: 60 });
  });

  it("an older app that knows no time still saves and edits its sets", async () => {
    const id = uuid();
    expect(await push({ type: "set.add", id, itemId, setNumber: 1, weight: "20", repetitions: 8 })).toMatchObject({ status: "applied" });
    expect(await stored(id)).toMatchObject({ repetitions: 8, durationSeconds: null });

    const timed = (await add({ weight: 10, repetitions: 0, durationSeconds: 45 })).body.data.id;
    const later = new Date(Date.now() + 1000);
    expect(await push({ type: "set.update", id: timed, weight: "12.5" }, later)).toMatchObject({ status: "applied" });
    expect(await stored(timed)).toMatchObject({ durationSeconds: 45, repetitions: 0 });
    expect((await call("patch", `/api/workouts/sets/${timed}`, { weight: 12.5, repetitions: 0 })).status).toBe(400);
    expect((await call("patch", `/api/workouts/sets/${timed}`, { repetitions: 12 })).status).toBe(200);
    expect(await stored(timed)).toMatchObject({ durationSeconds: null, repetitions: 12 });
  });

  it("is left out of the weight records, the progression and the volume, but counts as a set", async () => {
    await prisma.workoutSet.createMany({
      data: [
        { itemId, setNumber: 1, weight: 20, repetitions: 10 },
        { itemId, setNumber: 2, weight: 100, repetitions: 0, durationSeconds: 60 },
      ],
    });
    await rebuildExerciseStatsFromCompletedWorkouts(user.id, exerciseId);
    const stats = await prisma.exerciseUserStats.findFirstOrThrow();
    expect([Number(stats.maxWeight), stats.maxWeightReps]).toEqual([20, 10]);
    expect((await call("get", `/api/workouts/stats/progression/${exerciseId}`)).body.data.points).toMatchObject([{ maxSetWeight: 20, volume: 200 }]);
    const later = await prisma.workout.create({
      data: { userId: user.id, status: "COMPLETED", workoutDate: new Date("2026-12-22"), items: { create: { exerciseId, orderInWorkout: 1, sets: { create: { setNumber: 1, weight: 0, repetitions: 0, durationSeconds: 50 } } } } },
    });
    await rebuildExerciseStatsFromCompletedWorkouts(user.id, exerciseId);
    const after = await prisma.exerciseUserStats.findFirstOrThrow();
    expect([Number(after.maxWeight), Number(after.lastWeight), after.lastReps, after.totalWorkouts]).toEqual([20, 20, 10, 2]);
    expect(after.lastWorkoutDate).toEqual(later.workoutDate);
    expect((await call("get", `/api/workouts/stats/progression/${exerciseId}`)).body.data.points).toHaveLength(1);
    await prisma.workout.delete({ where: { id: later.id } });
    expect((await call("get", "/api/workouts/stats/overview")).body.data).toMatchObject({ totalSets: 2, totalVolume: 200 });
  });
});

describe("the measure a person chose", () => {
  it("syncs between the PWA and the app, one exercise at a time, and is nobody else's", async () => {
    const other = uuid();
    const { cursor, upserts } = await pull();
    expect(upserts.profile.timedExercises).toBeNull();
    expect(upserts.exercises[0]).toMatchObject({ timed: false });
    expect((await call("patch", "/api/auth/me", { exerciseTimed: { exerciseId, timed: true } })).body.data.timedExercises).toEqual({ [exerciseId]: true });
    expect(await push({ type: "profile.setExerciseTimed", id: user.id, exerciseId: other, timed: false })).toMatchObject({ status: "applied" });
    const both = { [exerciseId]: true, [other]: false };
    expect((await pull(cursor)).upserts.profile.timedExercises).toEqual(both);
    expect((await call("get", "/api/auth/me")).body.data.timedExercises).toEqual(both);

    const stranger = await createTestUser();
    expect((await call("get", "/api/auth/me", undefined, stranger)).body.data.timedExercises).toBeNull();
    expect(await push({ type: "profile.setExerciseTimed", id: stranger.id, exerciseId, timed: true })).toMatchObject({ status: "rejected", code: "forbidden" });
    expect((await call("patch", "/api/auth/me", { exerciseTimed: { exerciseId: "x", timed: true } })).status).toBe(400);
  });

  it("moves with a merge; the choice made for the right exercise wins", async () => {
    const admin = await createTestUser({ isAdmin: true });
    const both = await createTestUser();
    const into = (await createTestExercise(null, "Deska")).id;
    await prisma.user.update({ where: { id: user.id }, data: { timedExercises: { [exerciseId]: true } } });
    await prisma.user.update({ where: { id: both.id }, data: { timedExercises: { [exerciseId]: true, [into]: false } } });
    expect((await call("post", `/api/admin/exercises/${exerciseId}/merge`, { intoId: into }, admin)).status).toBe(200);
    const of = async (id: string) => (await prisma.user.findUniqueOrThrow({ where: { id } })).timedExercises;
    expect(await of(user.id)).toEqual({ [into]: true });
    expect(await of(both.id)).toEqual({ [into]: false });
    expect(await of(admin.id)).toBeNull();
  });
});
