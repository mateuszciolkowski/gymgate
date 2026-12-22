import { createPublicKey } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Phone notifications about a coach's change (ADR 075): addresses per account, one empty signal per change. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const auth = (u: User) => ({ Authorization: `Bearer ${tokenFor(u)}` });
const post = (u: User, path: string, body: object = {}) => request(app).post(`/api${path}`).set(auth(u)).send(body);
const PRIVATE_KEY = Buffer.alloc(32, 7).toString("base64url");
const FCM = "https://fcm.googleapis.com/fcm/send/abc";
const APPLE = "https://web.push.apple.com/QabC";

let coach: User;
let client: User;
let sent: { url: string; init: RequestInit }[];
let provider: (url: string) => Promise<Response>;
const devices = async () => (await prisma.pushDevice.findMany({ orderBy: { address: "asc" } })).map((d) => [d.userId, d.address]);

beforeEach(async () => {
  await resetDb();
  coach = await createTestUser();
  client = await createTestUser();
  vi.stubEnv("VAPID_PRIVATE_KEY", PRIVATE_KEY);
  sent = [];
  provider = async () => new Response(null, { status: 201 });
  vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    sent.push({ url: String(url), init: init! });
    return provider(String(url));
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const publicKey = async () => (await request(app).get("/api/push/key").set(auth(client))).body.data.publicKey as string | null;
const publish = async (exerciseId: string) =>
  post(coach, `/coach/clients/${client.id}/plans/publish`, {
    planKey: null, name: "Siła", activate: false, base: [],
    days: [{ id: null, dayName: null, shortName: null, dayOptional: false, exerciseIds: [exerciseId], alternatives: {}, supersetGroups: {} }],
  });
const linked = async () => {
  const { code } = (await post(coach, "/coach/invites")).body.data;
  expect((await post(client, "/coach/invites/accept", { code })).status).toBe(200);
  return (await createTestExercise(null)).id;
};
/** The send runs after the answer. */
const until = (ready: () => boolean | Promise<boolean>) => vi.waitFor(async () => expect(await ready()).toBe(true));

describe("addresses", () => {
  it("needs an account; without a server key nothing is offered", async () => {
    expect((await request(app).get("/api/push/key")).status).toBe(401);
    expect(Buffer.from((await publicKey())!, "base64url")).toHaveLength(65);
    vi.stubEnv("VAPID_PRIVATE_KEY", "");
    expect(await publicKey()).toBeNull();
    vi.stubEnv("VAPID_PRIVATE_KEY", "nonsense");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await publicKey()).toBeNull();
  });

  it("is stored once and belongs to whoever uses the device now", async () => {
    expect((await post(client, "/push/devices", { address: FCM })).status).toBe(204);
    expect((await post(client, "/push/devices", { address: FCM })).status).toBe(204);
    expect(await devices()).toEqual([[client.id, FCM]]);
    await post(coach, "/push/devices", { address: FCM });
    expect(await devices()).toEqual([[coach.id, FCM]]);
  });

  it("only the owner removes it; deleting the account removes it too", async () => {
    await post(client, "/push/devices", { address: FCM });
    await post(client, "/push/devices", { address: APPLE });
    expect((await post(coach, "/push/devices/remove", { address: FCM })).status).toBe(204);
    expect(await devices()).toHaveLength(2);
    expect((await post(client, "/push/devices/remove", { address: FCM })).status).toBe(204);
    expect(await devices()).toEqual([[client.id, APPLE]]);
    await prisma.user.delete({ where: { id: client.id } });
    expect(await devices()).toEqual([]);
  });

  it.each([
    "http://fcm.googleapis.com/x",
    "https://localhost/x",
    "https://169.254.169.254/latest",
    "https://fcm.googleapis.com.evil.com/x",
    "https://evilpush.apple.com/x",
    "https://fcm.googleapis.com:8443/x",
    "https://user:pass@fcm.googleapis.com/x",
    "not a url",
  ])("refuses %s", async (address) => {
    expect((await post(client, "/push/devices", { address })).status).toBe(400);
    expect(await devices()).toEqual([]);
  });

  it("an address given again counts as new", async () => {
    await post(client, "/push/devices", { address: FCM });
    const long = new Date(Date.now() - 864e5);
    await prisma.pushDevice.updateMany({ data: { createdAt: long } });
    await post(client, "/push/devices", { address: FCM });
    expect((await prisma.pushDevice.findFirstOrThrow({ where: { address: FCM } })).createdAt.getTime()).toBeGreaterThan(long.getTime());
  });

  it("keeps the ten newest", async () => {
    for (let i = 0; i < 12; i++) await post(client, "/push/devices", { address: `${FCM}${String(i).padStart(2, "0")}` });
    expect((await devices()).map(([, a]) => a!.slice(-2))).toEqual(["02", "03", "04", "05", "06", "07", "08", "09", "10", "11"]);
  });
});

describe("a coach's change", () => {
  it("sends every device of the trainee one empty, signed signal", async () => {
    const exerciseId = await linked();
    await post(client, "/push/devices", { address: FCM });
    await post(client, "/push/devices", { address: APPLE });
    await post(coach, "/push/devices", { address: `${FCM}-coach` });
    expect((await publish(exerciseId)).status).toBe(200);
    await until(() => sent.length === 2);
    expect(sent.map((s) => s.url).sort()).toEqual([FCM, APPLE].sort());

    const { init } = sent.find((s) => s.url === FCM)!;
    expect(init.body).toBeUndefined(); // the provider learns nothing about the plan or the people
    expect(init).toMatchObject({ method: "POST", redirect: "error" });
    const headers = new Headers(init.headers);
    expect(Number(headers.get("TTL"))).toBeGreaterThan(0);
    const [, token, key] = /^vapid t=(.+), k=(.+)$/.exec(headers.get("Authorization")!)!;
    expect(key).toBe(await publicKey());
    const raw = Buffer.from(key!, "base64url");
    const verifyKey = createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: raw.subarray(1, 33).toString("base64url"), y: raw.subarray(33).toString("base64url") } });
    const claims = jwt.verify(token!, verifyKey, { algorithms: ["ES256"], audience: "https://fcm.googleapis.com" }) as jwt.JwtPayload;
    expect(claims.sub).toMatch(/^https:/);
    expect(claims.exp! - Date.now() / 1000).toBeLessThan(24 * 3600);
  });

  it("another active plan and a deletion signal too; choosing the same plan again and a refusal do not", async () => {
    const exerciseId = await linked();
    const first = (await publish(exerciseId)).body.data.planKey as string;
    const base = `/coach/clients/${client.id}`;
    await post(client, "/push/devices", { address: FCM });
    await post(coach, `${base}/active-plan`, { planKey: first });
    await until(() => sent.length === 1);
    await post(coach, `${base}/active-plan`, { planKey: first });
    expect((await request(app).delete(`/api${base}/plans/${first}`).set(auth(coach))).status).toBe(409);
    await new Promise((r) => setTimeout(r, 150));
    expect(sent).toHaveLength(1);
    const other = await prisma.workoutPlan.create({ data: { name: "Inny", creatorUserId: client.id } });
    expect((await request(app).delete(`/api${base}/plans/${other.id}`).set(auth(coach))).status).toBe(204);
    await until(() => sent.length === 2);
  });

  it("an address the provider no longer knows is removed; a failing one stays", async () => {
    const exerciseId = await linked();
    await post(client, "/push/devices", { address: FCM });
    await post(client, "/push/devices", { address: APPLE });
    provider = async (url) => {
      if (url === APPLE) throw new TypeError("fetch failed");
      return new Response(null, { status: 410 });
    };
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect((await publish(exerciseId)).status).toBe(200);
    await until(async () => (await devices()).length === 1);
    expect(await devices()).toEqual([[client.id, APPLE]]);
  });

  it("a silent provider does not hold the coach's answer", async () => {
    const exerciseId = await linked();
    await post(client, "/push/devices", { address: FCM });
    provider = () => new Promise(() => undefined);
    expect((await publish(exerciseId)).status).toBe(200);
    await until(() => sent.length === 1);
    expect(sent[0]!.init.signal).toBeInstanceOf(AbortSignal);
  });

  it("without a key nothing is sent", async () => {
    const exerciseId = await linked();
    await post(client, "/push/devices", { address: FCM });
    vi.stubEnv("VAPID_PRIVATE_KEY", "");
    expect((await publish(exerciseId)).status).toBe(200);
    await new Promise((r) => setTimeout(r, 100));
    expect(sent).toEqual([]);
  });
});
