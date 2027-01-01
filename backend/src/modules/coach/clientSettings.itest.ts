import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Settings of another person, changed by a coach or an admin (ADR 174). */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const as = (u: User) => ({ Authorization: `Bearer ${tokenFor(u)}` });
const read = (u: User, path: string) => request(app).get(`/api${path}`).set(as(u));
const change = (u: User, path: string, body: object) => request(app).patch(`/api${path}`).set(as(u)).send(body);

let coach: User;
let client: User;
let admin: User;
let byCoach: string;
let byAdmin: string;

beforeEach(async () => {
  await resetDb();
  [coach, client, admin] = [await createTestUser(), await createTestUser(), await createTestUser({ isAdmin: true })];
  await prisma.coachLink.create({ data: { coachUserId: coach.id, clientUserId: client.id, status: "ACTIVE", expiresAt: new Date() } });
  byCoach = `/coach/clients/${client.id}/settings`;
  byAdmin = `/admin/users/${client.id}/settings`;
});
const unread = async () => (await read(client, "/coach/me")).body.data.settingsNotices as { id: string; coachName: string; changes: object[] }[];

describe("a coach", () => {
  it("reads and changes only what was sent, and the person's own settings show it", async () => {
    await change(client, "/auth/me", { hintSettings: { pace: "often" }, trainingSettings: { plates: true }, bodyWeight: { date: "2026-12-01", kg: 81.5 } });
    const before = await read(coach, byCoach);
    expect(before.body.data).toEqual({ hintSettings: { pace: "often" }, trainingSettings: { plates: true }, weeklyGoals: null, timedExercises: null });

    const answer = await change(coach, byCoach, { hintSettings: { enabled: true }, trainingSettings: { reserve: true }, weeklyGoals: [{ week: 0, goal: 1 }, { week: 2975, goal: 3 }] });
    expect(answer.status).toBe(200);
    const expected = { hintSettings: { pace: "often", enabled: true }, trainingSettings: { plates: true, reserve: true }, weeklyGoals: [{ week: 0, goal: 1 }, { week: 2975, goal: 3 }] };
    expect(answer.body.data).toMatchObject(expected);
    expect((await read(client, "/auth/me")).body.data).toMatchObject(expected);
  });

  it("several changes are one message, a change taken back leaves none, and accepting an older one keeps the newer", async () => {
    await change(coach, byCoach, { trainingSettings: { reserve: true } });
    await change(coach, byCoach, { trainingSettings: { restSeconds: 90 } });
    await change(coach, byCoach, { trainingSettings: { restSeconds: 120 } });
    const [first, ...others] = await unread();
    expect(others).toEqual([]);
    expect(first).toMatchObject({ coachName: `${coach.firstName} ${coach.lastName}`, changes: [{ key: "reserve", before: null, after: true }, { key: "restSeconds", before: null, after: 120 }] });

    await change(coach, byCoach, { trainingSettings: { plates: true } });
    await request(app).post("/api/coach/notices/seen").set(as(client)).send({ ids: [first!.id] });
    const [second] = await unread();
    expect(second!.changes).toHaveLength(3);
    await request(app).post("/api/coach/notices/seen").set(as(client)).send({ ids: [second!.id] });
    expect(await unread()).toEqual([]);

    await change(coach, byCoach, { trainingSettings: { reserve: false } });
    expect(await unread()).toHaveLength(1);
    await change(coach, byCoach, { trainingSettings: { reserve: true } });
    expect(await unread()).toEqual([]);
    expect((await change(coach, byCoach, { trainingSettings: { reserve: true } })).status).toBe(200); // nothing new
    expect(await unread()).toEqual([]);
  });

  it("settings of one exercise carry its name; a private exercise of somebody else is refused and nothing is saved", async () => {
    const [squat, secret] = [await createTestExercise(null, "Przysiad"), await createTestExercise(coach.id, "Tajne trenera")];
    await change(coach, byCoach, { hintSettings: { ranges: { [squat.id]: { repMin: 6, repMax: 8 } } }, exerciseTimed: { exerciseId: squat.id, timed: true } });
    expect((await unread())[0]!.changes).toEqual([
      { key: "ranges", exerciseId: squat.id, exerciseName: "Przysiad", before: null, after: { repMin: 6, repMax: 8 } },
      { key: "timed", exerciseId: squat.id, exerciseName: "Przysiad", before: null, after: true },
    ]);
    const refused = await change(coach, byCoach, { hintSettings: { enabled: true, sets: { [secret.id]: 4 } } });
    expect(refused.status).toBe(400);
    expect((await read(coach, byCoach)).body.data.hintSettings).not.toHaveProperty("enabled");
  });

  it("nobody but the coach gets in, and not after the end; bad and empty bodies are refused", async () => {
    const stranger = await createTestUser();
    for (const u of [stranger, client]) {
      expect((await read(u, byCoach)).status).toBe(403);
      expect((await change(u, byCoach, { trainingSettings: { reserve: true } })).status).toBe(403);
    }
    for (const body of [{}, { bodyWeight: { date: "2026-12-01", kg: 80 } }, { trainingSettings: { restSeconds: 75 } }]) {
      expect((await change(coach, byCoach, body)).status).toBe(400);
    }
    await prisma.coachLink.updateMany({ data: { status: "ENDED" } });
    expect((await change(coach, byCoach, { trainingSettings: { reserve: true } })).status).toBe(403);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: client.id } })).trainingSettings).toBeNull();
  });
});

describe("an admin", () => {
  it("changes them without a message; one visit is one entry with what changed", async () => {
    expect((await change(admin, byAdmin, { trainingSettings: { reserve: true } })).status).toBe(200);
    await change(admin, byAdmin, { trainingSettings: { reserve: false, plates: true } });
    expect((await read(admin, byAdmin)).body.data.trainingSettings).toEqual({ reserve: false, plates: true });
    expect(await unread()).toEqual([]);
    const { entries } = (await read(admin, "/admin/log")).body.data;
    expect(entries.filter((e: { action: string }) => e.action === "SETTINGS_CHANGED")).toMatchObject([
      { settings: [{ key: "reserve", before: null, after: false }, { key: "plates", before: null, after: true }] },
    ]);
    expect((await change(coach, byAdmin, { trainingSettings: { reserve: true } })).status).toBe(403);
    expect((await read(admin, "/admin/users/11111111-1111-4111-8111-111111111111/settings")).status).toBe(404);
  });
});

it("the person's export has the messages", async () => {
  await change(coach, byCoach, { trainingSettings: { reserve: true } });
  expect(JSON.stringify((await read(client, "/auth/export")).body)).toContain("coachSettingsNotices");
});
