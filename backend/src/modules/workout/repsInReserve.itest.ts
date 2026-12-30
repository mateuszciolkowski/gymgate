import { randomUUID as uuid } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Repetitions left in reserve (#590, ADR 157, 158): saved with the set and changed later. */

const app = createApp();
let user: Awaited<ReturnType<typeof createTestUser>>;
let setId: string;

const call = (method: "get" | "post" | "patch", path: string, body?: object) => request(app)[method](path).set({ Authorization: `Bearer ${tokenFor(user)}` }).send(body);
let clock = 0;
const push = async (fields: object) =>
  (await call("post", "/api/sync/push", { deviceId: "d", ops: [{ opId: uuid(), at: new Date(Date.now() + ++clock * 1000).toISOString(), ...fields }] })).body.data?.results[0];
const saved = async () => (await prisma.workoutSet.findUniqueOrThrow({ where: { id: setId } })).repsInReserve;

beforeEach(async () => {
  await resetDb();
  user = await createTestUser();
  const exerciseId = (await createTestExercise(null, "Przysiad")).id;
  const workout = await prisma.workout.create({
    data: { userId: user.id, status: "DRAFT", workoutDate: new Date("2026-12-20"), items: { create: { exerciseId, orderInWorkout: 1, sets: { create: { setNumber: 1, weight: 60, repetitions: 8 } } } } },
    include: { items: { include: { sets: true } } },
  });
  setId = workout.items[0]!.sets[0]!.id;
});

describe("repetitions in reserve", () => {
  it("travel both ways and can be taken back", async () => {
    const { cursor } = (await call("get", "/api/sync/pull")).body.data;
    expect((await call("patch", `/api/workouts/sets/${setId}`, { repsInReserve: 2 })).body.data).toMatchObject({ repsInReserve: 2, repetitions: 8 });
    expect((await call("get", `/api/sync/pull?cursor=${cursor}`)).body.data.upserts.workoutSets).toMatchObject([{ id: setId, repsInReserve: 2 }]);
    expect(await push({ type: "set.update", id: setId, repsInReserve: 0 })).toMatchObject({ status: "applied" });
    expect(await saved()).toBe(0);
    expect(await push({ type: "set.update", id: setId, repsInReserve: null })).toMatchObject({ status: "applied" });
    expect(await saved()).toBeNull();
  });

  it("are saved with a new set, from the PWA and from the app", async () => {
    const itemId = (await prisma.workoutSet.findUniqueOrThrow({ where: { id: setId } })).itemId;
    expect((await call("post", `/api/workouts/items/${itemId}/sets`, { weight: 60, repetitions: 8, repsInReserve: 2 })).body.data).toMatchObject({ repsInReserve: 2 });
    const id = uuid();
    expect(await push({ type: "set.add", id, itemId, setNumber: 3, weight: "60", repetitions: 8, repsInReserve: 2 })).toMatchObject({ status: "applied" });
    expect(await prisma.workoutSet.findUniqueOrThrow({ where: { id } })).toMatchObject({ repsInReserve: 2 });
  });

  it("stay when an older app edits the set, and anything outside 0 to 4 is refused", async () => {
    await call("patch", `/api/workouts/sets/${setId}`, { repsInReserve: 4 });
    await push({ type: "set.update", id: setId, weight: "65" });
    expect(await saved()).toBe(4);
    for (const repsInReserve of [5, -1, 1.5]) expect((await call("patch", `/api/workouts/sets/${setId}`, { repsInReserve })).status).toBe(400);
    expect(await saved()).toBe(4);
  });
});
