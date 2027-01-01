import { randomUUID as uuid } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestUser, resetDb, tokenFor } from "../../test/db.js";

/** Training settings on the account (ADR 173): the PWA writes over REST, the app over sync, both read the same. */

const app = createApp();
let user: Awaited<ReturnType<typeof createTestUser>>;
const call = (method: "get" | "post" | "patch", path: string, body?: object) =>
  request(app)[method](path).set({ Authorization: `Bearer ${tokenFor(user)}` }).send(body);
const push = async (fields: object) =>
  (await call("post", "/api/sync/push", { deviceId: "d", ops: [{ opId: uuid(), at: new Date().toISOString(), type: "profile.setTrainingSettings", ...fields }] })).body.data.results[0];
const pull = async (cursor?: string) => (await call("get", `/api/sync/pull${cursor ? `?cursor=${cursor}` : ""}`)).body.data;
const patch = (trainingSettings: object) => call("patch", "/api/auth/me", { trainingSettings });

beforeEach(async () => {
  await resetDb();
  user = await createTestUser();
});

describe("training settings", () => {
  it("saved by either client reach the other, and changes of both stay", async () => {
    const { cursor, upserts } = await pull();
    expect(upserts.profile.trainingSettings).toBeNull();
    expect((await patch({ reserve: true, weightStep: 2.5 })).body.data.trainingSettings).toEqual({ reserve: true, weightStep: 2.5 });
    expect(await push({ id: user.id, trainingSettings: { restSeconds: 120, weightStep: 5 } })).toMatchObject({ status: "applied" });
    const both = { reserve: true, weightStep: 5, restSeconds: 120 };
    expect((await pull(cursor)).upserts.profile.trainingSettings).toEqual(both);
    expect((await call("get", "/api/auth/me")).body.data.trainingSettings).toEqual(both);
  });

  it("refuses bad values and another person's account", async () => {
    expect((await patch({ restSeconds: 7 })).status).toBe(400);
    expect((await patch({ statsUnit: "stone" })).status).toBe(400);
    const stranger = await createTestUser();
    expect(await push({ id: stranger.id, trainingSettings: { reserve: true } })).toMatchObject({ status: "rejected", code: "forbidden" });
  });
});
