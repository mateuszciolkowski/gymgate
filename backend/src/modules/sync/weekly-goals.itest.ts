import { randomUUID as uuid } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestUser, resetDb, tokenFor } from "../../test/db.js";

/** Weekly goals on the account (ADR 022, merge: ADR 026): the PWA writes through the profile, the app through sync. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const auth = (u: User) => ({ Authorization: `Bearer ${tokenFor(u)}` });
const patch = (u: User, weeklyGoals: unknown) => request(app).patch("/api/auth/me").set(auth(u)).send({ weeklyGoals });
const pull = async (u: User, cursor?: string) =>
  (await request(app).get(`/api/sync/pull${cursor ? `?cursor=${cursor}` : ""}`).set(auth(u))).body.data;
const push = async (u: User, fields: object) =>
  (await request(app).post("/api/sync/push").set(auth(u)).send({ deviceId: "d", ops: [{ opId: uuid(), type: "profile.setWeeklyGoals", at: new Date().toISOString(), ...fields }] })).body.data.results[0];

describe("weekly goals on the account", () => {
  let user: User;
  beforeEach(async () => {
    await resetDb();
    user = await createTestUser();
  });

  it("a goal saved by the PWA reaches the app through an incremental pull", async () => {
    const { cursor, upserts } = await pull(user);
    expect(upserts.profile.weeklyGoals).toBeNull();
    const goals = [{ week: 0, goal: 3 }, { week: 2900, goal: 2 }];
    expect((await patch(user, goals)).body.data.weeklyGoals).toEqual(goals);
    expect((await pull(user, cursor)).upserts.profile.weeklyGoals).toEqual(goals);
  });

  it("a goal pushed by the app is what the PWA reads; another account is refused", async () => {
    const goals = [{ week: 2900, goal: 4 }];
    expect(await push(user, { id: user.id, weeklyGoals: goals })).toMatchObject({ status: "applied" });
    expect((await request(app).get("/api/auth/me").set(auth(user))).body.data.weeklyGoals).toEqual(goals);
    expect(await push(user, { id: (await createTestUser()).id, weeklyGoals: goals })).toMatchObject({ status: "rejected", code: "forbidden" });
  });

  it("an app copy older than the PWA's keeps the PWA's past week (ADR 026)", async () => {
    await patch(user, [{ week: 2900, goal: 3 }, { week: 2910, goal: 4 }]); // PWA, week 2910
    // The app missed week 2910 while offline and changes week 2911 from its old list.
    await push(user, { id: user.id, weeklyGoals: [{ week: 2900, goal: 3 }, { week: 2911, goal: 2 }] });
    expect((await request(app).get("/api/auth/me").set(auth(user))).body.data.weeklyGoals).toEqual([
      { week: 2900, goal: 3 },
      { week: 2910, goal: 4 },
      { week: 2911, goal: 2 },
    ]);
  });

  it("a late offline push keeps the later week the PWA set meanwhile (ADR 026)", async () => {
    await patch(user, [{ week: 2900, goal: 3 }, { week: 2911, goal: 4 }]); // PWA, week 2911
    // The app set 2 in week 2910 while offline; its op reaches the server only now.
    await push(user, { id: user.id, weeklyGoals: [{ week: 2900, goal: 3 }, { week: 2910, goal: 2 }] });
    expect((await request(app).get("/api/auth/me").set(auth(user))).body.data.weeklyGoals).toEqual([
      { week: 2900, goal: 3 },
      { week: 2910, goal: 2 },
      { week: 2911, goal: 4 },
    ]);
  });

  it("refuses an empty, unordered or out-of-range list", async () => {
    for (const bad of [[], [{ week: 1, goal: 8 }], [{ week: 2, goal: 1 }, { week: 2, goal: 3 }], null]) expect((await patch(user, bad)).status).toBe(400);
  });
});
