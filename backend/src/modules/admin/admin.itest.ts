import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import { deleteUser } from "../user/user.repository.js";
import { TEST_PASSWORD, createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Admin panel (ADR 107): only an admin gets in, and every opened person is logged. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const get = (u: User, path: string) => request(app).get(`/api/admin${path}`).set({ Authorization: `Bearer ${tokenFor(u)}` });

const send = (u: User, method: "post" | "delete", path: string, body: object = {}) =>
  request(app)[method](`/api/admin${path}`).set({ Authorization: `Bearer ${tokenFor(u)}` }).send(body);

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
    for (const path of ["/users", `/users/${other.id}`, "/log", "/feedback"]) {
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

describe("changing plans (ADR 108)", () => {
  const body = (exerciseIds: string[], over: object = {}) => ({
    planKey: null, name: "Góra dół", base: [], activate: true, days: [{ id: null, dayName: "Góra", exerciseIds }, { id: null, dayName: "Dół", exerciseIds }], ...over,
  });
  const actions = async () => (await prisma.adminLog.findMany({ orderBy: { createdAt: "asc" } })).map((e) => e.action);
  const notices = async (u: User) =>
    (await request(app).get("/api/coach/me").set({ Authorization: `Bearer ${tokenFor(u)}` })).body.data.notices as { kind: string; coachName: string; planName: string }[];

  it("creates, edits, activates and deletes without a coach link; each leaves a notice and an entry", async () => {
    const [squat, row] = [await createTestExercise(null, "Przysiad"), await createTestExercise(null, "Wiosło")];
    const solo = await prisma.workoutPlan.create({ data: { name: "Solo", creatorUserId: anna.id, items: { create: { exerciseId: squat.id, orderInPlan: 0 } } } });
    const created = await send(admin, "post", `/users/${anna.id}/plans/publish`, body([squat.id]));
    expect(created.status).toBe(200);
    const { planKey } = created.body.data;

    const seen = (await get(admin, `/users/${anna.id}`)).body.data;
    expect(seen.activePlanKey).toBe(planKey);
    const days = seen.plans.filter((p: { programId: string | null }) => p.programId === planKey) as { id: string; dayName: string; updatedAt: string }[];
    const edit = body([], {
      planKey, activate: false, base: days.map(({ id, updatedAt }) => ({ id, updatedAt })),
      days: days.map((d) => ({ id: d.id, dayName: d.dayName, exerciseIds: d.dayName === "Dół" ? [squat.id, row.id] : [squat.id] })),
    });
    expect((await send(admin, "post", `/users/${anna.id}/plans/publish`, edit)).status).toBe(200);
    // The same edit again starts from the old plan: refused, not written over.
    expect((await send(admin, "post", `/users/${anna.id}/plans/publish`, edit)).status).toBe(409);

    expect((await send(admin, "delete", `/users/${anna.id}/plans/${planKey}`)).status).toBe(409); // active
    expect((await send(admin, "post", `/users/${anna.id}/active-plan`, { planKey: solo.id })).status).toBe(200);
    expect((await send(admin, "delete", `/users/${anna.id}/plans/${planKey}`)).status).toBe(200);
    expect((await prisma.workoutPlan.findMany({ where: { creatorUserId: anna.id } })).map((p) => p.name)).toEqual(["Solo"]);

    // Reading again right after a change is the same visit: no "OPENED" in between.
    expect(await actions()).toEqual(["PLAN_CREATED", "PLAN_UPDATED", "PLAN_ACTIVATED", "PLAN_DELETED"]);
    const updated = await prisma.adminLog.findFirstOrThrow({ where: { action: "PLAN_UPDATED" } });
    const names = (list: { name: string; exercises: { name: string }[] }[]) => Object.fromEntries(list.map((d) => [d.name, d.exercises.map((e) => e.name)]));
    const details = updated.details as unknown as Record<"before" | "after", Parameters<typeof names>[0]>;
    expect(names(details.before)).toEqual({ Góra: ["Przysiad"], Dół: ["Przysiad"] });
    expect(names(details.after)).toEqual({ Góra: ["Przysiad"], Dół: ["Przysiad", "Wiosło"] });
    expect((await get(admin, "/log")).body.data.entries[0]).toMatchObject({ action: "PLAN_DELETED", planName: "Góra dół", subjectName: "Anna Kowalska" });

    const got = await notices(anna);
    expect(got.map((n) => n.kind)).toEqual(["DELETED", "ACTIVATED", "UPDATED", "CREATED"]);
    expect(new Set(got.map((n) => n.coachName))).toEqual(new Set(["Administrator GymGate"]));
    expect(JSON.stringify(got)).not.toContain(admin.id);
  });

  it("the entry stays after the person deletes the account, without the plan", async () => {
    const squat = await createTestExercise(null, "Przysiad");
    await send(admin, "post", `/users/${anna.id}/plans/publish`, body([squat.id]));
    await deleteUser(anna.id);
    expect(await prisma.adminLog.findMany()).toMatchObject([{ action: "PLAN_CREATED", details: null }]);
    expect((await get(admin, "/log")).body.data.entries[0]).toMatchObject({ planName: null, subjectName: null });
  });

  it("refuses everyone else and a wrong target, and changes nothing", async () => {
    const squat = await createTestExercise(null, "Przysiad");
    const secret = await createTestExercise(admin.id, "Tajne admina");
    const solo = await prisma.workoutPlan.create({ data: { name: "Solo", creatorUserId: anna.id } });
    for (const u of [anna, other]) {
      expect((await send(u, "post", `/users/${anna.id}/plans/publish`, body([squat.id]))).status).toBe(403);
      expect((await send(u, "post", `/users/${anna.id}/active-plan`, { planKey: solo.id })).status).toBe(403);
      expect((await send(u, "delete", `/users/${anna.id}/plans/${solo.id}`)).status).toBe(403);
    }
    expect((await send(admin, "post", `/users/${anna.id}/plans/publish`, body([secret.id]))).status).toBe(400);
    expect((await send(admin, "delete", `/users/${other.id}/plans/${solo.id}`)).status).toBe(404); // someone else's plan
    expect((await send(admin, "post", "/users/00000000-0000-4000-8000-000000000000/plans/publish", body([squat.id]))).status).toBe(404);
    expect(await prisma.workoutPlan.count()).toBe(1);
    expect(await prisma.adminLog.count()).toBe(0);
    expect(await notices(anna)).toEqual([]);
  });
});

describe("seeing the app as a person", () => {
  const as = (u: User, person: User, path: string, method: "get" | "post" | "patch" | "delete" = "get") =>
    request(app)[method](path).set({ Authorization: `Bearer ${tokenFor(u)}`, "X-View-As": person.id });
  const start = (u: User) => send(u, "post", `/users/${anna.id}/view`);

  it("reads as the person, without private data, only after the entry in the log", async () => {
    await addWorkout(anna, "COMPLETED");
    expect((await as(admin, anna, "/api/auth/me")).status).toBe(403);
    expect((await start(admin)).status).toBe(200);
    const me = await as(admin, anna, "/api/auth/me");
    expect(me.body.data).toMatchObject({ id: anna.id, firstName: "Anna", isAdmin: false, phone: null, bodyWeights: null });
    const workouts = await as(admin, anna, "/api/workouts");
    expect(workouts.status).toBe(200);
    expect(JSON.stringify(workouts.body)).toContain("Przysiad COMPLETED");
    expect(JSON.stringify(workouts.body)).not.toContain("prywatna notatka");
    const gym = await prisma.gym.create({ data: { name: "Garaż", creatorUserId: anna.id } });
    await prisma.gymMachine.create({ data: { userId: anna.id, gymId: gym.id, name: "Wyciąg", thumb: "data:image/webp;base64,AAAA" } });
    const machines = await as(admin, anna, "/api/gym-machines");
    expect(JSON.stringify(machines.body)).toContain("Wyciąg");
    expect(JSON.stringify(machines.body)).not.toContain("AAAA");
    expect(await prisma.adminLog.count({ where: { action: "VIEWED", subjectUserId: anna.id } })).toBe(1);
  });

  it("refuses changes, closed addresses and everyone who is not an admin", async () => {
    await start(admin);
    expect((await as(admin, anna, "/api/workouts", "post")).status).toBe(403);
    expect((await as(admin, anna, "/api/auth/me", "patch")).status).toBe(403);
    expect((await as(admin, anna, "/api/auth/account", "delete")).status).toBe(403);
    for (const path of ["/api/auth/export", "/api/coach/me", `/api/gym-photos/${anna.id}/${anna.id}`, "/api/admin/users", "/api/sync/pull", "/api/auth/me/../export"]) {
      expect((await as(admin, anna, path)).status, path).toBe(403);
    }
    expect((await as(other, anna, "/api/auth/me")).status).toBe(403);
    expect((await start(other)).status).toBe(403);
    expect(await prisma.workout.count()).toBe(0);
  });

  it("ends by itself", async () => {
    await start(admin);
    await prisma.adminLog.updateMany({ data: { createdAt: new Date(Date.now() - 61 * 60 * 1000) } });
    expect((await as(admin, anna, "/api/auth/me")).status).toBe(403);
  });
});

describe("the account", () => {
  const call = (method: "post" | "patch" | "delete", path: string, body: object = {}, u = admin) =>
    request(app)[method](`/api/admin/users/${path}`).set({ Authorization: `Bearer ${tokenFor(u)}` }).send(body);
  const login = () => request(app).post("/api/auth/login").send({ email: anna.email, password: TEST_PASSWORD });
  const confirm = () => ({ email: anna.email, password: TEST_PASSWORD });

  it("renames only with the admin's password and logs both names", async () => {
    const body = { firstName: "Ania", lastName: "Nowak" };
    expect((await call("patch", `${anna.id}/account`, { ...body, password: "zle" })).status).toBe(403);
    expect((await call("patch", `${anna.id}/account`, { ...body, password: TEST_PASSWORD })).status).toBe(200);
    expect(await prisma.user.findUnique({ where: { id: anna.id } })).toMatchObject(body);
    expect(await prisma.adminLog.findFirst({ where: { action: "ACCOUNT_RENAMED" } })).toMatchObject({ details: { before: "Anna Kowalska", after: "Ania Nowak" } });
  });

  it("sends links without changing the e-mail or the password", async () => {
    expect((await call("post", `${anna.id}/password-link`)).status).toBe(200);
    expect((await call("post", `${anna.id}/email`, { newEmail: "nowy@test.local", password: TEST_PASSWORD })).status).toBe(200);
    expect((await call("post", `${anna.id}/email`, { newEmail: other.email, password: TEST_PASSWORD })).status).toBe(409);
    expect((await prisma.authToken.findMany({ where: { userId: anna.id } })).map((t) => t.type).sort()).toEqual(["EMAIL_CHANGE", "PASSWORD_RESET"]);
    expect((await prisma.user.findUnique({ where: { id: anna.id } }))?.email).toBe(anna.email);
    expect((await login()).status).toBe(200);
  });

  it("logs the person out everywhere", async () => {
    const mobile = await request(app).post("/api/auth/mobile/login").send({ email: anna.email, password: TEST_PASSWORD, deviceId: "telefon" });
    const old = tokenFor(anna);
    expect((await call("post", `${anna.id}/logout`)).status).toBe(200);
    expect((await request(app).get("/api/auth/me").set({ Authorization: `Bearer ${old}` })).status).toBe(401);
    expect((await request(app).post("/api/auth/mobile/refresh").send({ refreshToken: mobile.body.data.refreshToken })).status).toBe(401);
    expect((await login()).status).toBe(200);
  });

  it("blocks first, erases nothing, and can be undone", async () => {
    await addWorkout(anna, "COMPLETED");
    expect((await call("post", `${anna.id}/deletion`, { ...confirm(), email: other.email })).status).toBe(400);
    expect((await call("post", `${anna.id}/deletion`, { ...confirm(), password: "zle" })).status).toBe(403);
    expect((await call("post", `${anna.id}/deletion`, confirm())).status).toBe(200);
    expect((await login()).status).toBe(403);
    expect(await prisma.workout.count({ where: { userId: anna.id } })).toBe(1);
    expect((await call("delete", `${anna.id}/deletion`)).status).toBe(200);
    expect((await login()).status).toBe(200);
  });

  it("erases for good only after 14 days, only this account", async () => {
    await addWorkout(anna, "COMPLETED");
    await addWorkout(other, "COMPLETED");
    expect((await call("delete", anna.id, confirm())).status).toBe(409);
    await call("post", `${anna.id}/deletion`, confirm());
    expect((await call("delete", anna.id, confirm())).status).toBe(409);
    await prisma.user.update({ where: { id: anna.id }, data: { deletionRequestedAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000) } });
    expect((await call("delete", anna.id, { ...confirm(), password: "zle" })).status).toBe(403);
    expect((await call("delete", anna.id, confirm())).status).toBe(200);
    expect(await prisma.user.count({ where: { id: anna.id } })).toBe(0);
    expect(await prisma.workout.findMany({ select: { userId: true } })).toEqual([{ userId: other.id }]);
    expect(await prisma.adminLog.count({ where: { action: "ACCOUNT_DELETED", subjectUserId: anna.id } })).toBe(1);
  });

  it("never touches an admin's account, also the admin's own", async () => {
    const second = await createTestUser({ isAdmin: true });
    for (const target of [admin, second]) {
      expect((await call("post", `${target.id}/deletion`, { email: target.email, password: TEST_PASSWORD })).status).toBe(403);
      expect((await call("post", `${target.id}/logout`)).status).toBe(403);
    }
    expect((await call("post", `${anna.id}/logout`, {}, other)).status).toBe(403);
  });
});

describe("reports (ADR 176)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  const patch = (u: User, number: string, body: object) => request(app).patch(`/api/admin/feedback/${number}`).set({ Authorization: `Bearer ${tokenFor(u)}` }).send(body);

  it("lists and changes them for an admin only, and checks what comes in", async () => {
    const issue = { number: 7, title: "t", body: "Więcej motywów", state: "open", labels: [{ name: "feedback" }, { name: "enhancement" }], created_at: "2026-12-30T10:00:00Z", html_url: "https://github.com/o/r/issues/7" };
    const github = vi.fn(async (url: string, init?: RequestInit) => Response.json(url.includes("?") ? [issue] : init?.method === "PATCH" ? { ...issue, state: "closed", state_reason: "completed" } : issue));
    vi.stubGlobal("fetch", github);
    vi.stubEnv("GITHUB_FEEDBACK_TOKEN", "secret");
    expect((await patch(anna, "7", { status: "DONE" })).status).toBe(403);
    for (const [number, body] of [["x", { status: "DONE" }], ["7", { status: "GONE" }], ["7", {}], ["7", { message: " a " }], ["7", { message: "a".repeat(10_001) }]] as const) expect((await patch(admin, number, body)).status).toBe(400);
    expect((await get(admin, "/feedback?state=all")).status).toBe(400);
    expect(github).not.toHaveBeenCalled();
    expect((await get(admin, "/feedback")).body.data).toMatchObject({ reports: [{ number: 7, type: "IDEA", message: "Więcej motywów", status: "OPEN" }], next: null });
    await get(admin, "/feedback?state=closed&page=2");
    expect(github.mock.calls.at(-1)![0]).toContain("state=closed&per_page=50&page=2");
    expect((await patch(admin, "7", { status: "DONE" })).body.data.status).toBe("DONE");
  });
});
