import { randomUUID as uuid } from "node:crypto";
import request from "supertest";
import { beforeEach, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { changesAfter, createTestExercise, createTestUser, lastChangeSeq, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Merging a double into the right exercise (ADR 123). */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const call = (u: User, method: "get" | "post" | "put" | "patch", path: string, body?: object) =>
  request(app)[method](path).set({ Authorization: `Bearer ${tokenFor(u)}` }).send(body);

let admin: User;
let anna: User;
let double: { id: string };
let squat: { id: string };
let lunge: { id: string };

const workout = (user: User, day: string, sets: Array<[string, number]>, status: "COMPLETED" | "DRAFT" = "COMPLETED") =>
  prisma.workout.create({
    data: {
      userId: user.id, status, workoutDate: new Date(`2026-12-${day}T10:00:00Z`),
      items: { create: sets.map(([exerciseId, weight], n) => ({ exerciseId, orderInWorkout: n + 1, sets: { create: { setNumber: 1, weight, repetitions: 5 } } })) },
    },
    include: { items: true },
  });
const merge = (intoId = squat.id, fromId = double.id) => call(admin, "post", `/api/admin/exercises/${fromId}/merge`, { intoId });
const push = async (ops: object[]) =>
  (await call(anna, "post", "/api/sync/push", { deviceId: "phone", ops: ops.map((o) => ({ opId: uuid(), at: new Date().toISOString(), ...o })) })).body.data.results as Array<{ status: string; error?: string }>;

beforeEach(async () => {
  await resetDb();
  admin = await createTestUser({ isAdmin: true });
  anna = await createTestUser();
  double = await createTestExercise(anna.id, "Siady ze sztangą");
  squat = await createTestExercise(null, "Przysiad");
  lunge = await createTestExercise(null, "Wykroki");
});

it("moves the workouts, joins the records and removes the double, without touching the times of the rows", async () => {
  await workout(anna, "10", [[squat.id, 80]]);
  const heavy = await workout(anna, "12", [[double.id, 100], [lunge.id, 20]]);
  const time = heavy.items[0]!.updatedAt;
  const seq = await lastChangeSeq();

  const res = await merge();
  expect(res.body.data).toMatchObject({ id: squat.id, name: "Przysiad", author: null, workoutCount: 2 });
  expect(await prisma.exercise.findUnique({ where: { id: double.id } })).toBeNull();
  const moved = await prisma.workoutItem.findUniqueOrThrow({ where: { id: heavy.items[0]!.id }, include: { sets: true } });
  expect(moved).toMatchObject({ exerciseId: squat.id, updatedAt: time });
  expect(Number(moved.sets[0]!.weight)).toBe(100);
  const stats = await prisma.exerciseUserStats.findMany({ where: { userId: anna.id } });
  expect(stats.map((s) => [s.exerciseId, Number(s.maxWeight), s.totalWorkouts])).toEqual([[squat.id, 100, 2]]);

  // The phone hears about the moved row before the deleted exercise: the other order would drop the sets.
  const changes = (await changesAfter(seq)).map((c) => `${c.entity}:${c.entityId}`);
  expect(changes.indexOf(`workoutItem:${heavy.items[0]!.id}`)).toBeGreaterThanOrEqual(0);
  expect(changes.indexOf(`workoutItem:${heavy.items[0]!.id}`)).toBeLessThan(changes.lastIndexOf(`exercise:${double.id}`));
  expect((await prisma.adminLog.findFirstOrThrow()).subjectUserId).toBe(anna.id);
  expect((await call(admin, "get", "/api/admin/log")).body.data.entries[0]).toMatchObject({ action: "EXERCISE_MERGED", exerciseName: "Siady ze sztangą → Przysiad" });
});

it("merges plans, their alternatives and their history", async () => {
  const create = async (name: string, exerciseIds: string[], extra: object = {}) =>
    (await call(anna, "post", "/api/plans", { name, exerciseIds, ...extra })).body.data.id as string;
  const one = await create("Tylko duplikat", [double.id, lunge.id], { alternatives: { [lunge.id]: [double.id, squat.id] } });
  const both = await create("Oba naraz", [squat.id, double.id, lunge.id], { supersetGroups: { [double.id]: "g", [lunge.id]: "g" }, alternatives: { [squat.id]: [double.id] } });
  await call(anna, "put", `/api/plans/${one}`, { exerciseIds: [lunge.id, double.id] }); // leaves an edit in the history

  expect((await merge()).status).toBe(200);
  const items = async (planId: string) =>
    (await prisma.workoutPlanItem.findMany({ where: { planId }, orderBy: { orderInPlan: "asc" } })).map((i) => [i.exerciseId, i.alternativeExerciseIds, i.supersetGroup]);
  expect(await items(one)).toEqual([[lunge.id, [squat.id], null], [squat.id, [], null]]);
  expect(await items(both)).toEqual([[squat.id, [], null], [lunge.id, [], null]]);
  const versions = await prisma.workoutPlanVersion.findMany();
  expect(JSON.stringify(versions)).not.toContain(double.id);
  expect(versions.find((v) => v.planId === both)?.exercises).toEqual([{ exerciseId: squat.id, name: "Przysiad" }, { exerciseId: lunge.id, name: "Wykroki" }]);
});

it("keeps both notes for the next workout and gives the right exercise the photos it lacks", async () => {
  await prisma.exercisePendingNote.createMany({ data: [{ userId: anna.id, exerciseId: double.id, note: "Szerzej" }, { userId: anna.id, exerciseId: squat.id, note: "Pas" }] });
  const image = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5]).toString("base64");
  const added = (await call(admin, "put", `/api/admin/exercises/${double.id}/photos/START`, { image })).body.data.photos[0].photoUrl;
  const res = await merge();
  expect(res.body.data.photos.map((p: { photoUrl: string }) => p.photoUrl)).toEqual([added]);
  expect((await request(app).get(`/uploads/${added}`)).status).toBe(200);
  expect((await prisma.exercisePendingNote.findMany()).map((n) => [n.exerciseId, n.note])).toEqual([[squat.id, "Pas\nSzerzej"]]);
});

it("moves a coach's message; the one at the right exercise wins", async () => {
  const at = "2027-01-02T10:00:00.000Z";
  const tip = (note: string) => ({ weight: null, reps: null, note, at });
  await prisma.user.update({ where: { id: anna.id }, data: { coachTips: { [double.id]: tip("Wolniej"), [lunge.id]: tip("Krok dłuższy") } } });
  const bob = await createTestUser();
  await prisma.user.update({ where: { id: bob.id }, data: { coachTips: { [double.id]: tip("Stara"), [squat.id]: tip("Nowa") } } });
  expect((await merge()).status).toBe(200);
  const tips = async (id: string) => (await prisma.user.findUniqueOrThrow({ where: { id }, select: { coachTips: true } })).coachTips;
  expect(await tips(anna.id)).toEqual({ [squat.id]: tip("Wolniej"), [lunge.id]: tip("Krok dłuższy") });
  expect(await tips(bob.id)).toEqual({ [squat.id]: tip("Nowa") });
});

it("saves what a phone or the PWA did offline with the old exercise under the right one", async () => {
  const open = await workout(anna, "20", [], "DRAFT");
  await merge();
  const [itemId, planId] = [uuid(), uuid()];
  const results = await push([
    { type: "item.add", id: itemId, workoutId: open.id, exerciseId: double.id, orderInWorkout: 1 },
    { type: "set.add", id: uuid(), itemId, setNumber: 1, weight: 90, repetitions: 5 },
    { type: "plan.create", id: planId, name: "Z telefonu", exerciseIds: [double.id, squat.id, lunge.id], supersetGroups: { [double.id]: "g", [lunge.id]: "g" }, isPublic: false },
    { type: "exercise.update", id: double.id, name: "Inna nazwa" },
    { type: "exercise.delete", id: double.id },
  ]);
  expect(results.map((r) => r.status)).toEqual(["applied", "applied", "applied", "superseded", "applied"]);
  expect(await prisma.workoutItem.findUniqueOrThrow({ where: { id: itemId }, include: { sets: true } })).toMatchObject({ exerciseId: squat.id, sets: [{ repetitions: 5 }] });
  expect((await prisma.workoutPlanItem.findMany({ where: { planId }, orderBy: { orderInPlan: "asc" } })).map((i) => [i.exerciseId, i.supersetGroup])).toEqual([[squat.id, null], [lunge.id, null]]);
  expect(await prisma.exercise.count({ where: { id: squat.id, name: "Przysiad" } })).toBe(1);

  const added = await call(anna, "post", `/api/workouts/${open.id}/exercises`, { exerciseId: double.id });
  expect(added.body.data).toMatchObject({ exerciseId: squat.id });

  // Merged on into a third one: the first id still finds its way.
  await merge(lunge.id, squat.id);
  expect((await call(anna, "post", `/api/workouts/${open.id}/exercises`, { exerciseId: double.id })).body.data).toMatchObject({ exerciseId: lunge.id });
});

it("refuses an exercise its people could not see, itself, a missing one, and anybody but an admin", async () => {
  const other = await createTestUser();
  const foreign = await createTestExercise(other.id, "Cudze");
  const mine = await createTestExercise(anna.id, "Drugie moje");
  await workout(anna, "12", [[double.id, 100]]);
  expect((await merge(foreign.id)).status).toBe(400);
  expect((await merge(double.id)).status).toBe(400);
  expect((await merge(mine.id, squat.id)).status).toBe(400); // a shared one into a private one
  expect((await merge(uuid())).status).toBe(404);
  expect((await call(anna, "post", `/api/admin/exercises/${double.id}/merge`, { intoId: squat.id })).status).toBe(403);
  expect(await prisma.workoutItem.count({ where: { exerciseId: double.id } })).toBe(1);
  expect((await merge(mine.id)).status).toBe(200);
  expect(await prisma.workoutItem.count({ where: { exerciseId: mine.id } })).toBe(1);
});
