import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { TEST_PASSWORD, createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";
import { activityWritten } from "./activity.service.js";
import { journal as start } from "./activity.start.js";

/** The admin's journal of what people do in both clients (#637, ADR 140). */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const BROWSER = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)";
const APP = "GymGate/12 CFNetwork/1490 Darwin/23";

let admin: User;
let anna: User;
let squat: Awaited<ReturnType<typeof createTestExercise>>;

const as = (u: User, method: "get" | "post" | "patch" | "delete", path: string, agent = BROWSER) =>
  request(app)[method](`/api${path}`).set({ Authorization: `Bearer ${tokenFor(u)}`, "User-Agent": agent });
const entries = async (action?: string) => {
  await activityWritten();
  return prisma.activityLog.findMany({ where: { userId: anna.id, ...(action && { action }) }, orderBy: [{ at: "asc" }, { id: "asc" }] });
};
const journal = async (query = "") => {
  await activityWritten();
  const res = await as(admin, "get", `/admin/activity${query}`);
  expect(res.status).toBe(200);
  return res.body.data as { entries: { action: string; client: string; userName: string; details: unknown; id: string }[]; next: string | null };
};
const push = (ops: object[]) => as(anna, "post", "/sync/push", APP).send({ deviceId: "phone", ops: ops.map((op) => ({ opId: randomUUID(), at: new Date().toISOString(), ...op })) });

const DAY_MS = 24 * 60 * 60 * 1000;
beforeEach(async () => {
  start.starts = 0;
  await resetDb();
  admin = await createTestUser({ isAdmin: true });
  anna = await createTestUser();
  await prisma.user.update({ where: { id: anna.id }, data: { firstName: "Anna", lastName: "Kowalska" } });
  squat = await createTestExercise(null, "Przysiad");
});

describe("activity journal", () => {
  it("writes nothing before the day people were told about, also when the app sends it later", async () => {
    start.starts = Date.now() + DAY_MS;
    expect((await as(anna, "post", "/workouts").send({ workoutName: "Nogi" })).status).toBe(201);
    expect((await request(app).post("/api/auth/login").set("User-Agent", BROWSER).send({ email: anna.email, password: TEST_PASSWORD })).status).toBe(200);
    expect(await entries()).toEqual([]);
    start.starts = Date.now() - 1000;
    const made = new Date(start.starts - DAY_MS).toISOString();
    await push([{ at: made, type: "workout.create", id: randomUUID(), workoutDate: made, startedAt: made, workoutName: "Offline" }]);
    expect((await entries()).map((r) => r.action)).toEqual(["app.open"]);
  });

  it("writes what the PWA changes, with names, also of a deleted record", async () => {
    const workout = (await as(anna, "post", "/workouts").send({ workoutName: "Nogi" })).body.data;
    const added = await as(anna, "post", `/workouts/${workout.id}/exercises`).send({ exerciseId: squat.id, orderInWorkout: 1, notes: "tajna notatka" });
    expect(added.status).toBeLessThan(300);
    const item = await prisma.workoutItem.findFirstOrThrow({ where: { workoutId: workout.id } });
    expect((await as(anna, "post", `/workouts/items/${item.id}/sets`).send({ weight: 60, repetitions: 8, setNumber: 1 })).status).toBeLessThan(300);
    const set = await prisma.workoutSet.findFirstOrThrow({ where: { itemId: item.id } });
    expect((await as(anna, "delete", `/workouts/sets/${set.id}`)).status).toBeLessThan(300);

    const rows = await entries();
    expect(rows.map((r) => r.action).sort()).toEqual(["app.open", "item.add", "set.add", "set.delete", "workout.create"]);
    expect(rows.every((r) => r.client === "PWA")).toBe(true);
    const details = Object.fromEntries(rows.map((r) => [r.action, r.details]));
    expect(details).toMatchObject({ "workout.create": { name: "Nogi" }, "item.add": { name: "Przysiad" }, "set.add": { name: "Przysiad", weight: 60, repetitions: 8 }, "set.delete": { name: "Przysiad" } });
    expect(JSON.stringify(rows)).not.toContain("tajna");
  });

  it("writes every applied change of the app once, at the time it was made; a refused one is left out", async () => {
    const made = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
    const op = { opId: randomUUID(), at: made, type: "workout.create", id: randomUUID(), workoutDate: made, startedAt: made, workoutName: "Offline" };
    const res = await push([op, { type: "item.add", id: randomUUID(), workoutId: randomUUID(), exerciseId: squat.id, orderInWorkout: 1 }]);
    expect(res.body.data.results.map((r: { status: string }) => r.status)).toEqual(["applied", "rejected"]);
    await push([op]);
    const rows = await entries();
    expect(rows.map((r) => [r.action, r.client])).toEqual([["workout.create", "APP"], ["app.open", "APP"]]);
    expect(rows[0]!.at.toISOString()).toBe(made);
    expect(rows[0]!.details).toEqual({ name: "Offline" });
  });

  it("notes a sign-in and one visit, not every request; a wrong password and a failed change leave nothing", async () => {
    const login = (password: string) => request(app).post("/api/auth/login").set("User-Agent", BROWSER).send({ email: anna.email, password });
    expect((await login("zle-haslo")).status).toBe(401);
    expect(await entries()).toEqual([]);
    expect((await login(TEST_PASSWORD)).status).toBe(200);
    await as(anna, "get", "/auth/me");
    await as(anna, "get", "/workouts");
    expect((await as(anna, "delete", `/workouts/${randomUUID()}`)).status).toBeGreaterThanOrEqual(400);
    expect((await entries()).map((r) => r.action)).toEqual(["account.login"]);
  });

  it("says that the body weight was saved, never how much", async () => {
    expect((await as(anna, "patch", "/auth/me").send({ bodyWeight: { date: "2026-12-29", kg: 61.5 } })).status).toBe(200);
    const [row] = await entries("profile.setBodyWeight");
    expect(row!.details).toBeNull();
  });

  it("is for an admin only; the filters pick the person, the kind, the client and the days; pages follow each other", async () => {
    expect((await as(anna, "get", "/admin/activity")).status).toBe(403);
    await activityWritten();
    await prisma.activityLog.deleteMany();
    const day = 24 * 60 * 60 * 1000;
    await prisma.activityLog.createMany({
      data: [
        ...Array.from({ length: 210 }, () => ({ userId: anna.id, action: "set.add", client: "APP", at: new Date(Date.now() - 2 * day) })),
        { userId: anna.id, action: "gymMachine.create", client: "PWA", at: new Date(Date.now() - day) },
        { userId: anna.id, action: "set.add", client: "PWA", at: new Date(Date.now() - 91 * day) },
      ],
    });
    const first = await journal("?q=kowal%20anna");
    expect(first.entries).toHaveLength(200);
    expect(first.entries[0]).toMatchObject({ action: "gymMachine.create", userName: "Anna Kowalska" });
    const second = await journal(`?q=anna&after=${first.next}`);
    // The one older than 90 days is not shown.
    expect([second.entries.length, second.next]).toEqual([11, null]);
    expect(new Set([...first.entries, ...second.entries].map((e) => e.id)).size).toBe(211);
    expect((await journal("?kind=gym")).entries).toHaveLength(1);
    expect((await journal("?q=anna&client=PWA")).entries).toHaveLength(1);
    expect((await journal(`?q=anna&from=${new Date(Date.now() - 1.5 * day).toISOString()}`)).entries).toHaveLength(1);
    expect((await journal("?q=nikt")).entries).toEqual([]);
    expect((await as(admin, "get", "/admin/activity?kind=zle")).status).toBe(400);
  });

  it("an admin looking as the person leaves no trace in their journal; the journal goes with the account", async () => {
    await as(admin, "post", `/admin/users/${anna.id}/view`);
    expect((await as(admin, "get", "/workouts").set("X-View-As", anna.id)).status).toBe(200);
    expect(await entries()).toEqual([]);
    await as(anna, "get", "/workouts");
    expect(await entries()).toHaveLength(1);
    await prisma.user.delete({ where: { id: anna.id } });
    expect(await entries()).toEqual([]);
  });
});
