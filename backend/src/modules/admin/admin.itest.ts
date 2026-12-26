import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Admin panel (ADR 107): only an admin gets in, and every opened person is logged. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const get = (u: User, path: string) => request(app).get(`/api/admin${path}`).set({ Authorization: `Bearer ${tokenFor(u)}` });

let admin: User;
let anna: User;
let other: User;

beforeEach(async () => {
  await resetDb();
  admin = await createTestUser({ isAdmin: true });
  anna = await createTestUser();
  other = await createTestUser();
  await prisma.user.update({ where: { id: anna.id }, data: { firstName: "Anna", lastName: "Kowalska", phone: "600100200", bodyWeights: [{ date: "2026-12-01", kg: 61.5 }] } });
});

const addWorkout = async (user: User, status: "COMPLETED" | "DRAFT") => {
  const exercise = await createTestExercise(null, `Przysiad ${status}`);
  return prisma.workout.create({
    data: {
      userId: user.id,
      status,
      workoutName: status,
      workoutNotes: "prywatna notatka",
      workoutDate: new Date("2026-12-20T10:00:00Z"),
      items: { create: { exerciseId: exercise.id, orderInWorkout: 1, sets: { create: { setNumber: 1, weight: 60, repetitions: 8 } } } },
    },
  });
};

describe("access", () => {
  it("refuses everyone who is not an admin, on every address, and logs nothing", async () => {
    for (const path of ["/users", `/users/${other.id}`, "/log"]) {
      expect((await get(anna, path)).status).toBe(403);
      expect((await request(app).get(`/api/admin${path}`)).status).toBe(401);
    }
    expect(await prisma.adminLog.count()).toBe(0);
  });

  it("taking the role away works at once, also with an old token", async () => {
    await prisma.user.update({ where: { id: admin.id }, data: { isAdmin: false } });
    expect((await get(admin, "/users")).status).toBe(403);
  });
});

describe("people", () => {
  it("lists the most recently active first and finds by parts of the name or the e-mail", async () => {
    await addWorkout(anna, "COMPLETED");
    const { users, more } = (await get(admin, "/users")).body.data;
    expect(more).toBe(false);
    expect(users).toHaveLength(3);
    expect(users[0]).toMatchObject({ userId: anna.id, workoutCount: 1, activePlanName: null, isAdmin: false });

    const found = async (q: string) => (await get(admin, `/users?q=${encodeURIComponent(q)}`)).body.data.users.map((u: { userId: string }) => u.userId);
    expect(await found("kow ANN")).toEqual([anna.id]);
    expect(await found(other.email)).toEqual([other.id]);
    expect(await found("%")).toEqual([]);
  });

  it("shows plans and completed workouts, without private data, and leaves an entry", async () => {
    await addWorkout(anna, "COMPLETED");
    await addWorkout(anna, "DRAFT");
    await prisma.workoutPlan.create({ data: { name: "FBW", creatorUserId: anna.id } });
    const res = await get(admin, `/users/${anna.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ firstName: "Anna", email: anna.email });
    expect(res.body.data.plans.map((p: { name: string }) => p.name)).toEqual(["FBW"]);
    expect(res.body.data.workouts.map((w: { workoutName: string }) => w.workoutName)).toEqual(["COMPLETED"]);
    const text = JSON.stringify(res.body);
    for (const secret of ["600100200", "61.5", "prywatna notatka", "password", "tokenVersion"]) expect(text).not.toContain(secret);

    const [entry] = (await get(admin, "/log")).body.data.entries;
    expect(entry).toMatchObject({ action: "OPENED", subjectName: "Anna Kowalska" });
  });

  it("an entry stays after the account is gone; an unknown person is a 404 and no entry", async () => {
    await get(admin, `/users/${anna.id}`);
    await prisma.user.delete({ where: { id: anna.id } });
    expect((await get(admin, `/users/${anna.id}`)).status).toBe(404);
    const { entries } = (await get(admin, "/log")).body.data;
    expect(entries).toHaveLength(1);
    expect(entries[0].subjectName).toBeNull();
  });

  it("entries older than a year are dropped", async () => {
    await prisma.adminLog.create({ data: { adminUserId: admin.id, subjectUserId: other.id, action: "OPENED", createdAt: new Date(Date.now() - 366 * 864e5) } });
    await get(admin, `/users/${anna.id}`);
    expect((await prisma.adminLog.findMany()).map((e) => e.subjectUserId)).toEqual([anna.id]);
  });
});
