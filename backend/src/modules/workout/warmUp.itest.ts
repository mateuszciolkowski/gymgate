import { randomUUID as uuid } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Warm-up sets (#587, ADR 154): saved and synced like any set, left out of every number. */

const app = createApp();
let user: Awaited<ReturnType<typeof createTestUser>>;
let exerciseId: string;
let itemId: string;

const call = (method: "get" | "post" | "patch", path: string, body?: object) => request(app)[method](path).set({ Authorization: `Bearer ${tokenFor(user)}` }).send(body);
const push = async (fields: object, at = new Date()) =>
  (await call("post", "/api/sync/push", { deviceId: "d", ops: [{ opId: uuid(), at: at.toISOString(), ...fields }] })).body.data.results[0];
const pull = async (cursor?: string) => (await call("get", `/api/sync/pull${cursor ? `?cursor=${cursor}` : ""}`)).body.data;
const add = (body: object) => call("post", `/api/workouts/items/${itemId}/sets`, body);

beforeEach(async () => {
  await resetDb();
  user = await createTestUser();
  exerciseId = (await createTestExercise(null, "Przysiad")).id;
  const workout = await prisma.workout.create({
    data: { userId: user.id, status: "COMPLETED", workoutDate: new Date("2026-12-20"), items: { create: { exerciseId, orderInWorkout: 1 } } },
    include: { items: true },
  });
  itemId = workout.items[0]!.id;
});

describe("a warm-up set", () => {
  it("travels both ways: PWA to the app and the app to the PWA", async () => {
    const { cursor } = await pull();
    expect((await add({ weight: 40, repetitions: 10, warmUp: true })).body.data).toMatchObject({ warmUp: true });
    expect((await pull(cursor)).upserts.workoutSets).toMatchObject([{ weight: "40", warmUp: true }]);
    const id = uuid();
    expect(await push({ type: "set.add", id, itemId, setNumber: 2, weight: "50", repetitions: 5, warmUp: true })).toMatchObject({ status: "applied" });
    expect(await prisma.workoutSet.findUniqueOrThrow({ where: { id } })).toMatchObject({ warmUp: true });
    expect(await push({ type: "set.update", id, warmUp: false }, new Date(Date.now() + 1000))).toMatchObject({ status: "applied" });
    expect(await prisma.workoutSet.findUniqueOrThrow({ where: { id } })).toMatchObject({ warmUp: false });
  });

  it("an older app that does not know it saves plain sets and keeps the mark when it edits one", async () => {
    const id = uuid();
    await push({ type: "set.add", id, itemId, setNumber: 1, weight: "60", repetitions: 8 });
    expect(await prisma.workoutSet.findUniqueOrThrow({ where: { id } })).toMatchObject({ warmUp: false });
    const marked = (await add({ weight: 40, repetitions: 10, warmUp: true })).body.data.id;
    await push({ type: "set.update", id: marked, weight: "45" }, new Date(Date.now() + 1000));
    expect(await prisma.workoutSet.findUniqueOrThrow({ where: { id: marked } })).toMatchObject({ warmUp: true });
  });

  it("is left out of records, the chart, the volume and the set count, also after the mark is changed", async () => {
    await add({ weight: 60, repetitions: 5 });
    const heavy = (await add({ weight: 100, repetitions: 1, warmUp: true })).body.data.id;
    const stats = async () => {
      const row = await prisma.exerciseUserStats.findFirstOrThrow();
      return [Number(row.maxWeight), row.maxWeightReps];
    };
    expect(await stats()).toEqual([60, 5]);
    expect((await call("get", `/api/workouts/stats/progression/${exerciseId}`)).body.data.points).toMatchObject([{ maxSetWeight: 60, volume: 300 }]);
    expect((await call("get", "/api/workouts/stats/overview")).body.data).toMatchObject({ totalSets: 1, totalVolume: 300 });
    expect((await call("patch", `/api/workouts/sets/${heavy}`, { warmUp: false })).status).toBe(200);
    expect(await stats()).toEqual([100, 1]);
  });
});
