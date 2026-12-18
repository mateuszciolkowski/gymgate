import { randomUUID as uuid } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestUser, resetDb, tokenFor } from "../../test/db.js";

/** Body weight log on the account (ADR 038): the PWA writes through the profile, the app through sync, one day each. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const auth = (u: User) => ({ Authorization: `Bearer ${tokenFor(u)}` });
const patch = (u: User, bodyWeight: unknown) => request(app).patch("/api/auth/me").set(auth(u)).send({ bodyWeight });
const me = async (u: User) => (await request(app).get("/api/auth/me").set(auth(u))).body.data.bodyWeights;
const pull = async (u: User, cursor?: string) =>
  (await request(app).get(`/api/sync/pull${cursor ? `?cursor=${cursor}` : ""}`).set(auth(u))).body.data;
const push = async (u: User, fields: object) =>
  (await request(app).post("/api/sync/push").set(auth(u)).send({ deviceId: "d", ops: [{ opId: uuid(), type: "profile.setBodyWeight", at: new Date().toISOString(), ...fields }] })).body.data.results[0];

describe("body weight log on the account", () => {
  let user: User;
  beforeEach(async () => {
    await resetDb();
    user = await createTestUser();
  });

  it("an entry saved by the PWA reaches the app through an incremental pull", async () => {
    const { cursor, upserts } = await pull(user);
    expect(upserts.profile.bodyWeights).toBeNull();
    expect((await patch(user, { date: "2026-12-18", kg: 80.4 })).body.data.bodyWeights).toEqual([{ date: "2026-12-18", kg: 80.4 }]);
    expect((await pull(user, cursor)).upserts.profile.bodyWeights).toEqual([{ date: "2026-12-18", kg: 80.4 }]);
  });

  it("app and PWA logging different days keep both; null removes a day; another account is refused", async () => {
    await patch(user, { date: "2026-12-17", kg: 81 });
    expect(await push(user, { id: user.id, date: "2026-12-18", kg: 80.5 })).toMatchObject({ status: "applied" });
    expect(await me(user)).toEqual([{ date: "2026-12-17", kg: 81 }, { date: "2026-12-18", kg: 80.5 }]);
    expect(await push(user, { id: user.id, date: "2026-12-17", kg: null })).toMatchObject({ status: "applied" });
    expect(await me(user)).toEqual([{ date: "2026-12-18", kg: 80.5 }]);
    expect(await push(user, { id: (await createTestUser()).id, date: "2026-12-18", kg: 70 })).toMatchObject({ status: "rejected", code: "forbidden" });
  });

  it("refuses a bad date or weight", async () => {
    for (const bad of [{ date: "2026-02-30", kg: 80 }, { date: "18.12.2026", kg: 80 }, { date: "2026-12-18", kg: 19 }, { date: "2026-12-18", kg: 80.25 }, { date: "2026-12-18" }])
      expect((await patch(user, bad)).status).toBe(400);
  });
});
