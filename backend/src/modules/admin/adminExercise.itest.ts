import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { changesAfter, createTestExercise, createTestUser, lastChangeSeq, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Exercises in the admin panel (ADR 122). */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const call = (u: User, method: "get" | "post" | "patch" | "put" | "delete", path: string, body?: object) =>
  request(app)[method](path).set({ Authorization: `Bearer ${tokenFor(u)}` }).send(body);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5]).toString("base64");

let admin: User;
let anna: User;
let other: User;
let own: Awaited<ReturnType<typeof createTestExercise>>;
const url = (path = "") => `/api/admin/exercises/${own.id}${path}`;

beforeEach(async () => {
  await resetDb();
  admin = await createTestUser({ isAdmin: true });
  anna = await createTestUser();
  other = await createTestUser();
  own = await createTestExercise(anna.id, "Hack przysiad");
  await createTestExercise(null, "Przysiad");
  await prisma.workout.create({
    data: { userId: anna.id, status: "COMPLETED", workoutName: "A", workoutDate: new Date("2026-12-20T10:00:00Z"), items: { create: { exerciseId: own.id, orderInWorkout: 1, sets: { create: { setNumber: 1, weight: 60, repetitions: 8 } } } } },
  });
});

const actions = async () => (await prisma.adminLog.findMany({ orderBy: { createdAt: "asc" } })).map((e) => [e.action, e.subjectUserId, e.details]);
const listed = async (u: User) => (await call(u, "get", "/api/exercises")).body.data as Array<{ id: string; creatorUserId: string | null; photos: { photoStage: string; photoUrl: string }[] }>;

it("only an admin gets in", async () => {
  for (const [method, path] of [["get", "/api/admin/exercises"], ["patch", url()], ["post", url("/share")], ["put", url("/photos/START")], ["delete", url("/photos/START")]] as const) {
    expect((await call(anna, method, path, { name: "X", image: JPEG })).status).toBe(403);
  }
  expect(await prisma.exercise.count({ where: { creatorUserId: anna.id, name: "Hack przysiad" } })).toBe(1);
});

it("lists everybody's exercises with the author and the use, without the e-mail", async () => {
  const res = await call(admin, "get", "/api/admin/exercises");
  const entries = res.body.data.exercises;
  expect(entries).toHaveLength(2);
  expect(entries.find((e: { id: string }) => e.id === own.id)).toMatchObject({ author: { userId: anna.id }, workoutCount: 1 });
  expect(entries.find((e: { name: string }) => e.name === "Przysiad")).toMatchObject({ author: null, creatorUserId: null, workoutCount: 0 });
  expect(JSON.stringify(res.body)).not.toContain(anna.email);
});

it("edits a person's exercise, which stays theirs, and leaves an entry", async () => {
  const res = await call(admin, "patch", url(), { name: "Hack squat", equipment: "PLATE_LOADED", muscles: ["GLUTES", "CHEST"], primaryMuscles: ["GLUTES"] });
  expect(res.body.data).toMatchObject({ name: "Hack squat", equipment: "PLATE_LOADED", primaryMuscles: ["GLUTES"], author: { userId: anna.id } });
  expect(await actions()).toEqual([["EXERCISE_UPDATED", anna.id, { exerciseName: "Hack przysiad" }]]);
  expect((await call(admin, "get", "/api/admin/log")).body.data.entries[0]).toMatchObject({ exerciseName: "Hack przysiad", planName: null });
});

describe("make shared", () => {
  it("keeps the id, the history and the plan, reaches everyone and is no longer the author's", async () => {
    const plan = await prisma.workoutPlan.create({ data: { name: "FBW", creatorUserId: anna.id, items: { create: { exerciseId: own.id, orderInPlan: 1 } } } });
    const seq = await lastChangeSeq();
    const res = await call(admin, "post", url("/share"));
    expect(res.body.data).toMatchObject({ id: own.id, author: null, creatorUserId: null, workoutCount: 1 });

    expect(await prisma.workoutSet.count({ where: { item: { exerciseId: own.id, workout: { userId: anna.id } } } })).toBe(1);
    expect(await prisma.workoutPlanItem.count({ where: { planId: plan.id, exerciseId: own.id } })).toBe(1);
    expect((await listed(other)).map((e) => e.id)).toContain(own.id);
    expect((await listed(anna)).find((e) => e.id === own.id)?.creatorUserId).toBeNull();
    expect(await changesAfter(seq)).toContainEqual(expect.objectContaining({ scopeUserId: null, entity: "exercise", entityId: own.id }));
    expect(await actions()).toEqual([["EXERCISE_SHARED", anna.id, { exerciseName: "Hack przysiad" }]]);

    expect((await call(anna, "patch", `/api/exercises/${own.id}`, { name: "Moje" })).status).toBe(403);
    expect((await call(anna, "delete", `/api/exercises/${own.id}`)).status).toBe(403);
    expect((await call(admin, "post", url("/share"))).status).toBe(409);
  });

  it("stays when the author deletes the account", async () => {
    await call(admin, "post", url("/share"));
    await prisma.user.delete({ where: { id: anna.id } });
    expect(await prisma.exercise.count({ where: { id: own.id } })).toBe(1);
  });
});

describe("photos", () => {
  const photo = async () => (await listed(anna)).find((e) => e.id === own.id)!.photos;

  it("adds the start and the end, served at the usual address to anyone", async () => {
    const seq = await lastChangeSeq();
    expect((await call(admin, "put", url("/photos/END"), { image: JPEG })).status).toBe(200);
    expect((await call(admin, "put", url("/photos/START"), { image: JPEG })).status).toBe(200);
    const photos = await photo();
    expect(photos.map((p) => p.photoStage)).toEqual(["START", "END"]);
    const file = await request(app).get(`/uploads/${photos[0]!.photoUrl}`).set("Origin", "https://example.com");
    expect(file.status).toBe(200);
    expect(file.headers).toMatchObject({ "content-type": "image/jpeg", "access-control-allow-origin": "*" });
    expect(Buffer.from(file.body).toString("base64")).toBe(JPEG);
    expect(await changesAfter(seq)).toContainEqual(expect.objectContaining({ scopeUserId: anna.id, entity: "exercise", entityId: own.id }));
  });

  it("a replaced photo gets a new address and leaves no file behind; a removed one is gone", async () => {
    await call(admin, "put", url("/photos/START"), { image: JPEG });
    const [first] = await photo();
    await call(admin, "put", url("/photos/START"), { image: JPEG });
    const after = await photo();
    expect(after).toHaveLength(1);
    expect(after[0]!.photoUrl).not.toBe(first!.photoUrl);
    expect((await request(app).get(`/uploads/${first!.photoUrl}`)).status).toBe(404);
    await call(admin, "delete", url("/photos/START"));
    expect(await photo()).toEqual([]);
    expect(await prisma.exercisePhotoFile.count()).toBe(0);
  });

  it("refuses what is not a JPEG, an unknown stage and an unknown exercise", async () => {
    expect((await call(admin, "put", url("/photos/START"), { image: "PHN2Zz4=" })).status).toBe(400);
    expect((await call(admin, "put", url("/photos/SIDE"), { image: JPEG })).status).toBe(400);
    own = { ...own, id: "5ba2223f-387d-431f-b988-bdd05bab93b4" };
    expect((await call(admin, "put", url("/photos/START"), { image: JPEG })).status).toBe(404);
  });
});
