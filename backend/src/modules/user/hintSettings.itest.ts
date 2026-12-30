import { randomUUID as uuid } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Hint settings on the account (#592, ADR 149): the PWA writes over REST, the app over sync, both read the same. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
let user: User;
const call = (method: "get" | "post" | "patch", path: string, body?: object, u: User = user) =>
  request(app)[method](path).set({ Authorization: `Bearer ${tokenFor(u)}` }).send(body);
const push = async (fields: object) =>
  (await call("post", "/api/sync/push", { deviceId: "d", ops: [{ opId: uuid(), at: new Date().toISOString(), ...fields }] })).body.data.results[0];
const pull = async (cursor?: string) => (await call("get", `/api/sync/pull${cursor ? `?cursor=${cursor}` : ""}`)).body.data;
const patch = (hintSettings: object) => call("patch", "/api/auth/me", { hintSettings });

beforeEach(async () => {
  await resetDb();
  user = await createTestUser();
});

describe("hint settings", () => {
  it("saved by either client reach the other, and changes of both stay", async () => {
    const { cursor, upserts } = await pull();
    expect(upserts.profile.hintSettings).toBeNull();
    expect((await patch({ enabled: true, sets: { a: 4 } })).body.data.hintSettings).toEqual({ enabled: true, sets: { a: 4 } });
    expect(await push({ type: "profile.setHintSettings", id: user.id, hintSettings: { pace: "often", sets: { b: 2 } } })).toMatchObject({ status: "applied" });
    const both = { enabled: true, pace: "often", sets: { a: 4, b: 2 } };
    expect((await pull(cursor)).upserts.profile.hintSettings).toEqual(both);
    expect((await call("get", "/api/auth/me")).body.data.hintSettings).toEqual(both);
  });

  it("refuses bad values and another person's account", async () => {
    expect((await patch({ defaultSets: 99 })).status).toBe(400);
    expect((await patch({ commonRange: { repMin: 9, repMax: 3 } })).status).toBe(400);
    const stranger = await createTestUser();
    expect(await push({ type: "profile.setHintSettings", id: stranger.id, hintSettings: { enabled: true } })).toMatchObject({ status: "rejected", code: "forbidden" });
  });

  it("follow an exercise merged into another; the choice for the right one wins", async () => {
    const admin = await createTestUser({ isAdmin: true });
    const [from, into] = [(await createTestExercise(null, "Old")).id, (await createTestExercise(null, "Right")).id];
    await patch({ sets: { [from]: 5 }, muted: { [from]: true }, ranges: { [from]: { repMin: 4, repMax: 6 }, [into]: { repMin: 8, repMax: 10 } } });
    expect((await call("post", `/api/admin/exercises/${from}/merge`, { intoId: into }, admin)).status).toBe(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).hintSettings).toEqual({ sets: { [into]: 5 }, muted: { [into]: true }, ranges: { [into]: { repMin: 8, repMax: 10 } } });
  });
});
