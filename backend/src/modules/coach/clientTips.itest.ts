import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** What a coach asks for at the trainee's next workout with an exercise (ADR 177). */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const as = (u: User) => ({ Authorization: `Bearer ${tokenFor(u)}` });
const read = (u: User, path: string) => request(app).get(`/api${path}`).set(as(u));
const send = (u: User, exerciseId: string, body: object) => request(app).put(`/api/coach/clients/${client.id}/tips/${exerciseId}`).set(as(u)).send(body);

let coach: User;
let client: User;
let squat: string;
let linkId: string;

beforeEach(async () => {
  await resetDb();
  [coach, client] = [await createTestUser(), await createTestUser()];
  squat = (await createTestExercise(null, "Przysiad")).id;
  linkId = (await prisma.coachLink.create({ data: { coachUserId: coach.id, clientUserId: client.id, status: "ACTIVE", expiresAt: new Date() } })).id;
});

it("the trainee gets the weight, the repetitions and the coach's words, on the web and through sync", async () => {
  const before = (await read(client, "/sync/pull")).body.data.cursor as string;
  const answer = await send(coach, squat, { weight: 62.5, reps: 8, note: "  Kolana na zewnątrz  " });
  expect(answer.status).toBe(200);
  const tips = { [squat]: { weight: 62.5, reps: 8, note: "Kolana na zewnątrz", at: expect.any(String) } };
  expect(answer.body.data).toEqual(tips);
  expect((await read(coach, `/coach/clients/${client.id}/tips`)).body.data).toEqual(tips);
  expect((await read(client, "/auth/me")).body.data.coachTips).toEqual(tips);
  expect((await read(client, `/sync/pull?cursor=${encodeURIComponent(before)}`)).body.data.upserts.profile.coachTips).toEqual(tips);
});

it("only words, or only repetitions, are enough; a new message replaces the last and an empty one takes it back", async () => {
  await send(coach, squat, { weight: null, reps: null, note: "Wolniej w dół" });
  expect((await send(coach, squat, { weight: null, reps: 10, note: null })).body.data[squat]).toMatchObject({ weight: null, reps: 10, note: null });
  expect((await send(coach, squat, { weight: null, reps: null, note: " " })).body.data).toEqual({});
});

it("refuses strangers, the trainee, somebody else's exercise and bad values", async () => {
  const ok = { weight: 60, reps: null, note: null };
  for (const u of [await createTestUser(), client]) {
    expect((await send(u, squat, ok)).status).toBe(403);
    expect((await read(u, `/coach/clients/${client.id}/tips`)).status).toBe(403);
  }
  expect((await send(coach, (await createTestExercise(coach.id, "Tajne trenera")).id, ok)).status).toBe(400);
  for (const bad of [{ weight: 60 }, { ...ok, weight: 0 }, { ...ok, reps: 1.5 }, { ...ok, note: "x".repeat(501) }]) expect((await send(coach, squat, bad)).status).toBe(400);
  expect((await prisma.user.findUniqueOrThrow({ where: { id: client.id } })).coachTips).toBeNull();
});

describe("the end of the cooperation", () => {
  it("takes the waiting messages away; an old link does not touch those of the next coach", async () => {
    const end = () => request(app).delete(`/api/coach/links/${linkId}`).set(as(coach));
    await send(coach, squat, { weight: 60, reps: 5, note: null });
    expect((await end()).status).toBe(204);
    expect((await read(client, "/auth/me")).body.data.coachTips).toBeNull();

    const next = await createTestUser();
    await prisma.coachLink.create({ data: { coachUserId: next.id, clientUserId: client.id, status: "ACTIVE", expiresAt: new Date() } });
    await send(next, squat, { weight: 70, reps: 5, note: null });
    await end();
    expect((await read(client, "/auth/me")).body.data.coachTips[squat].weight).toBe(70);
  });
});
