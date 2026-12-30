import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** The link to a finished workout (#661, ADR 156): made by its owner, open to everyone, only the agreed data. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
let user: User;
let exerciseId: string;
let workoutId: string;

const as = (u: User, method: "get" | "post" | "delete", id = workoutId) => request(app)[method](`/api/shares/workouts/${id}`).set({ Authorization: `Bearer ${tokenFor(u)}` });
const open = (token: string) => request(app).get(`/api/shares/${token}`);
const workout = (date: string, sets: object[], over: object = {}) =>
  prisma.workout.create({
    data: {
      userId: user.id, status: "COMPLETED", workoutDate: new Date(date), workoutName: "Push", gymName: "Tajna siłownia", workoutNotes: "tajna notatka", durationSeconds: 3300,
      items: { create: { exerciseId, orderInWorkout: 1, notes: "tajna notatka", sets: { create: sets as never } } }, ...over,
    },
  });

beforeEach(async () => {
  await resetDb();
  user = await createTestUser();
  exerciseId = (await createTestExercise(null, "Wyciskanie")).id;
  await workout("2026-12-20T17:00:00Z", [{ setNumber: 1, weight: 75, repetitions: 8 }]);
  workoutId = (await workout("2026-12-30T23:30:00Z", [
    { setNumber: 1, weight: 40, repetitions: 10, warmUp: true },
    { setNumber: 2, weight: 80, repetitions: 8 },
  ])).id;
});

describe("a link to a workout", () => {
  it("shows the first name, the local day and the sets, and nothing private", async () => {
    const { token } = (await as(user, "post")).body.data;
    expect(token).toMatch(/^[\w-]{22}$/);
    const res = await open(token);
    expect(res.headers).toMatchObject({ "cache-control": "no-store", "x-robots-tag": "noindex" });
    expect(res.body.data).toEqual({
      firstName: user.firstName, name: "Push", date: "2026-12-31", durationSeconds: 3300,
      exercises: [{ name: "Wyciskanie", record: true, sets: [
        { weight: 40, repetitions: 10, durationSeconds: null, warmUp: true },
        { weight: 80, repetitions: 8, durationSeconds: null, warmUp: false },
      ] }],
    });
  });

  it("is made once, stops working when switched off, and the next one is new", async () => {
    expect((await as(user, "get")).body.data).toBeNull();
    const [a, ...others] = await Promise.all(Array.from({ length: 5 }, () => as(user, "post")));
    for (const b of others) expect(b.body.data).toEqual(a!.body.data);
    const { token } = a!.body.data;
    expect((await as(user, "get")).body.data).toEqual({ token });
    expect((await as(user, "delete")).status).toBe(200);
    expect((await open(token)).status).toBe(404);
    expect((await as(user, "post")).body.data.token).not.toBe(token);
  });

  it("only the owner makes, sees or switches off a link, and only of a finished workout", async () => {
    const stranger = await createTestUser();
    const { token } = (await as(user, "post")).body.data;
    for (const method of ["get", "post", "delete"] as const) expect((await as(stranger, method)).status).toBe(404);
    expect((await open(token)).status).toBe(200);
    expect((await request(app).post(`/api/shares/workouts/${workoutId}`)).status).toBe(401);
    const draft = await workout("2026-12-31", [], { status: "DRAFT" });
    expect((await as(user, "post", draft.id)).status).toBe(400);
  });

  it("goes away with a reopened workout, a deleted workout and an account marked for deletion", async () => {
    const { token } = (await as(user, "post")).body.data;
    const status = async () => (await open(token)).status;
    await prisma.workout.update({ where: { id: workoutId }, data: { status: "DRAFT" } });
    expect(await status()).toBe(404);
    await prisma.workout.update({ where: { id: workoutId }, data: { status: "COMPLETED" } });
    await prisma.user.update({ where: { id: user.id }, data: { deletionRequestedAt: new Date() } });
    expect(await status()).toBe(404);
    await prisma.user.update({ where: { id: user.id }, data: { deletionRequestedAt: null } });
    expect(await status()).toBe(200);
    await prisma.workout.delete({ where: { id: workoutId } });
    expect(await status()).toBe(404);
    expect(await prisma.workoutShare.count()).toBe(0);
  });

  it("a record beats every earlier workout; the first time and a warm-up are none", async () => {
    const record = async (id: string) => (await open((await as(user, "post", id)).body.data.token)).body.data.exercises[0].record;
    const first = await prisma.workout.findFirstOrThrow({ orderBy: { workoutDate: "asc" } });
    expect(await record(first.id)).toBe(false);
    const same = await workout("2027-01-02", [{ setNumber: 1, weight: 80, repetitions: 8 }, { setNumber: 2, weight: 120, repetitions: 1, warmUp: true }]);
    expect(await record(same.id)).toBe(false);
    const timed = await workout("2027-01-03", [{ setNumber: 1, weight: 0, repetitions: 0, durationSeconds: 60 }]);
    expect(await record(timed.id)).toBe(false);
    const longer = await workout("2027-01-04", [{ setNumber: 1, weight: 0, repetitions: 0, durationSeconds: 61 }]);
    expect(await record(longer.id)).toBe(true);
  });

  it("a machine of another gym is no record the first time (ADR 162)", async () => {
    await prisma.exercise.update({ where: { id: exerciseId }, data: { equipment: "MACHINE" } });
    // Without a home gym the workouts without a gym would count as done at the most used one.
    const base = await prisma.gym.create({ data: { name: "Domowa", creatorUserId: user.id } });
    await prisma.user.update({ where: { id: user.id }, data: { defaultGymId: base.id } });
    const gym = await prisma.gym.create({ data: { name: "Inna", creatorUserId: user.id } });
    const there = await workout("2027-01-02", [{ setNumber: 1, weight: 200, repetitions: 8 }], { gymId: gym.id });
    const { token } = (await as(user, "post", there.id)).body.data;
    expect((await open(token)).body.data.exercises[0].record).toBe(false);
    await workout("2027-01-03", [{ setNumber: 1, weight: 210, repetitions: 8 }], { gymId: gym.id });
    const home = await workout("2027-01-04", [{ setNumber: 1, weight: 82, repetitions: 8 }]);
    expect((await open((await as(user, "post", home.id)).body.data.token)).body.data.exercises[0].record).toBe(true);
  });
});
