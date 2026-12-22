import { randomUUID as uuid } from "node:crypto";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";
import { runInUserTx } from "../../config/txContext.js";
import { PlanRepository } from "../plan/plan.repository.js";

/** Coach and trainee (ADR 074): invitations, access, publishing a plan with one notice, late offline changes. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const auth = (u: User) => ({ Authorization: `Bearer ${tokenFor(u)}` });
const get = (u: User, path: string) => request(app).get(`/api/coach${path}`).set(auth(u));
const post = (u: User, path: string, body: object = {}) => request(app).post(`/api/coach${path}`).set(auth(u)).send(body);
const del = (u: User, path: string) => request(app).delete(`/api/coach${path}`).set(auth(u));
const push = (u: User, type: string, fields: object, at: Date) =>
  request(app).post("/api/sync/push").set(auth(u)).send({ deviceId: "d", ops: [{ opId: uuid(), type, at: at.toISOString(), ...fields }] })
    .then((r) => r.body.data.results[0] as { status: string; code?: string });

let coach: User;
let client: User;
let stranger: User;

beforeEach(async () => {
  await resetDb();
  coach = await createTestUser();
  client = await createTestUser();
  stranger = await createTestUser();
});
afterEach(() => vi.restoreAllMocks());

const invite = async (from = coach) => (await post(from, "/invites")).body.data as { id: string; code: string };
const link = async () => {
  const { id, code } = await invite();
  expect((await post(client, "/invites/accept", { code })).status).toBe(200);
  return id;
};

describe("invitations and access", () => {
  it("a code shows who invites, links once and gives the coach access", async () => {
    const { code } = await invite();
    expect((await get(coach, `/clients/${client.id}/plans`)).status).toBe(403);

    const preview = await post(client, "/invites/preview", { code: code.toLowerCase() });
    expect(preview.body.data).toEqual({ coachName: `${coach.firstName} ${coach.lastName}` });
    expect((await get(coach, `/clients/${client.id}/plans`)).status).toBe(403); // looking is no consent

    expect((await post(client, "/invites/accept", { code })).status).toBe(200);
    expect((await get(coach, `/clients/${client.id}/plans`)).status).toBe(200);
    expect((await get(client, "/me")).body.data).toMatchObject({ coach: { name: preview.body.data.coachName }, isCoach: false, notices: [] });
    expect((await get(coach, "/me")).body.data).toMatchObject({ coach: null, isCoach: true });

    expect((await post(stranger, "/invites/accept", { code })).status).toBe(404); // used
    expect(JSON.stringify(await prisma.coachLink.findMany())).not.toContain(code);
  });

  it("an unknown, used or expired code gives the same answer; the own code is refused", async () => {
    const { id, code } = await invite();
    expect((await post(coach, "/invites/accept", { code })).status).toBe(400);
    await prisma.coachLink.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const expired = await post(client, "/invites/accept", { code });
    const unknown = await post(client, "/invites/accept", { code: "ABCDEFGH" });
    expect([expired.status, unknown.status]).toEqual([404, 404]);
    expect(expired.body.error).toBe(unknown.body.error);
  });

  it("one coach per person, also when two codes are accepted at once", async () => {
    const [a, b] = [await invite(coach), await invite(stranger)];
    const answers = await Promise.all([a, b].map(({ code }) => post(client, "/invites/accept", { code })));
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await prisma.coachLink.count({ where: { status: "ACTIVE" } })).toBe(1);
  });

  it("either side ends the link and access is gone at once; a stranger cannot end it", async () => {
    const id = await link();
    expect((await del(stranger, `/links/${id}`)).status).toBe(404);
    expect((await get(coach, `/clients/${client.id}/plans`)).status).toBe(200);
    expect((await del(client, `/links/${id}`)).status).toBe(204);
    expect((await get(coach, `/clients/${client.id}/plans`)).status).toBe(403);
    expect((await get(client, "/me")).body.data.coach).toBeNull();
    expect((await link()) !== id).toBe(true); // can be linked again
  });

  it("the coach's list has names, training dates and invitations, longest without a workout first, and no private data", async () => {
    await link();
    const second = await createTestUser();
    await post(second, "/invites/accept", { code: (await invite()).code });
    await prisma.user.update({ where: { id: client.id }, data: { phone: "600700800", bodyWeights: [{ date: "2026-12-01", kg: 81.5 }] } });
    await prisma.workout.create({ data: { userId: client.id, workoutDate: new Date(), status: "COMPLETED", workoutNotes: "sekret" } });
    await prisma.workout.create({ data: { userId: second.id, workoutDate: new Date(), status: "DRAFT" } });
    const pending = await invite();

    const list = await get(coach, "/clients");
    expect(list.body.data.clients.map((c: { userId: string }) => c.userId)).toEqual([second.id, client.id]);
    expect(list.body.data.clients[0]).toMatchObject({ lastWorkoutAt: null, recentWorkouts: [], activePlanName: null });
    expect(list.body.data.clients[1].recentWorkouts).toHaveLength(1);
    expect(list.body.data.invites.map((i: { id: string }) => i.id)).toEqual([pending.id]);
    const plans = await get(coach, `/clients/${client.id}/plans`);
    for (const secret of [client.email, "600700800", "81.5", "sekret"]) {
      expect(list.text).not.toContain(secret);
      expect(plans.text).not.toContain(secret);
    }
    expect((await get(stranger, "/clients")).body.data).toEqual({ clients: [], invites: [] });
  });

  it("the data export has the coach's messages and links, without the invitation code", async () => {
    await link();
    const e = await createTestExercise(null, "A");
    await post(coach, `/clients/${client.id}/plans/publish`, { planKey: null, name: "Plan", days: [{ id: null, dayName: "A", exerciseIds: [e.id] }], base: [] });
    const data = async (u: User) => (await request(app).get("/api/auth/export").set(auth(u))).body;
    const mine = JSON.stringify(await data(client));
    expect(mine).toContain('"coachNotices":[{');
    expect(mine).toContain('"clientLinks":[{');
    const theirs = JSON.stringify(await data(coach));
    expect(theirs).toContain('"coachLinks":[{');
    expect(mine + theirs).not.toContain("codeHash");
  });

  it("deleting an account removes its links; the trainee keeps the unread notices", async () => {
    await link();
    const e = await createTestExercise(null, "A");
    await post(coach, `/clients/${client.id}/plans/publish`, { planKey: null, name: "Plan", days: [{ id: null, dayName: "A", exerciseIds: [e.id] }], base: [] });
    await prisma.user.delete({ where: { id: coach.id } });
    const me = (await get(client, "/me")).body.data;
    expect(me.coach).toBeNull();
    expect(me.notices).toHaveLength(1);
  });
});

describe("publishing", () => {
  let e: { id: string }[];
  let linkId: string;
  const url = () => `/clients/${client.id}/plans`;
  type Row = { id: string; updatedAt: string; name: string; dayName: string | null; dayOrder: number; currentVersion: number; items: { exerciseId: string }[] };
  const state = async () => (await get(coach, url())).body.data as { plans: Row[]; activePlanKey: string | null; changedByClient: Record<string, string> };
  const rows = async () => (await state()).plans.sort((a, b) => a.dayOrder - b.dayOrder);
  const dayOf = (r: Row) => ({ id: r.id as string | null, dayName: r.dayName, exerciseIds: r.items.map((i) => i.exerciseId) });
  const baseOf = (list: Row[]) => list.map(({ id, updatedAt }) => ({ id, updatedAt }));
  const publish = (body: object, who = coach) => post(who, `${url()}/publish`, body);
  /** A plan of the trainee with days A (e0, e1) and B (e2), sent by the coach. */
  const seed = async (extra: object = {}) => {
    const r = await publish({
      planKey: null, name: "FBW", base: [], ...extra,
      days: [{ id: null, dayName: "A", exerciseIds: [e[0]!.id, e[1]!.id] }, { id: null, dayName: "B", exerciseIds: [e[2]!.id] }],
    });
    expect(r.status).toBe(200);
    return r.body.data.planKey as string;
  };

  beforeEach(async () => {
    linkId = await link();
    e = await Promise.all(["Przysiad", "Wyciskanie", "Wiosłowanie", "Martwy ciąg"].map((n) => createTestExercise(null, n)));
  });

  it("a new plan lands on the trainee's account, can be made active, and leaves one notice", async () => {
    const key = await seed({ activate: true });
    const plans = await rows();
    expect(plans.map((p) => p.name)).toEqual(["FBW - A", "FBW - B"]);
    expect((await state()).activePlanKey).toBe(key);
    expect((await prisma.workoutPlan.findMany()).every((p) => p.creatorUserId === client.id && !p.isPublic)).toBe(true);
    const { notices } = (await get(client, "/me")).body.data;
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({ kind: "CREATED", planName: "FBW", version: 1, activePlanName: "FBW" });
    expect((await get(client, "/me")).text).not.toContain(coach.email);
  });

  it("a change raises every day to one version, keeps the old one's exercises and leaves one notice", async () => {
    const key = await seed();
    const [a, b] = await rows();
    const r = await publish({
      planKey: key, name: "FBW", base: baseOf([a!, b!]),
      days: [{ ...dayOf(a!), exerciseIds: [e[0]!.id, e[3]!.id] }, dayOf(b!), { id: null, dayName: "C", dayOptional: true, exerciseIds: [e[1]!.id] }],
    });
    expect(r.body.data).toMatchObject({ planKey: key, version: 2 });
    const after = await rows();
    expect(after.map((p) => [p.dayName, p.currentVersion])).toEqual([["A", 2], ["B", 2], ["C", 2]]);
    const v1 = await prisma.workoutPlanVersion.findUniqueOrThrow({ where: { planId_version: { planId: a!.id, version: 1 } } });
    expect((v1.exercises as { exerciseId: string }[]).map((x) => x.exerciseId)).toEqual([e[0]!.id, e[1]!.id]);
    const { notices } = (await get(client, "/me")).body.data;
    expect(notices).toHaveLength(2);
    expect(notices[0]).toMatchObject({
      kind: "UPDATED", version: 2, activePlanName: null,
      changes: { days: [{ name: "A", added: ["Martwy ciąg"], removed: ["Wyciskanie"] }, { name: "C", kind: "added" }] },
    });
  });

  it("a rename that swaps the day names starts no version", async () => {
    const key = await seed();
    const [a, b] = await rows();
    const r = await publish({ planKey: key, name: "FBW", base: baseOf([a!, b!]), days: [{ ...dayOf(a!), dayName: "B" }, { ...dayOf(b!), dayName: "A" }] });
    expect(r.status).toBe(200);
    expect(r.body.data.version).toBeNull();
    expect((await rows()).map((p) => [p.name, p.currentVersion])).toEqual([["FBW - B", 1], ["FBW - A", 1]]);
  });

  it("removing a day keeps its workouts and sets", async () => {
    const key = await seed();
    const [a, b] = await rows();
    const w = await prisma.workout.create({
      data: { userId: client.id, workoutDate: new Date(), status: "COMPLETED", workoutPlanId: b!.id, items: { create: { exerciseId: e[2]!.id, orderInWorkout: 1, sets: { create: { setNumber: 1, weight: 50, repetitions: 5 } } } } },
    });
    expect((await publish({ planKey: key, name: "FBW", base: baseOf([a!, b!]), days: [dayOf(a!)] })).status).toBe(200);
    expect(await rows()).toHaveLength(1);
    expect((await prisma.workout.findUniqueOrThrow({ where: { id: w.id } })).workoutPlanId).toBeNull();
    expect(await prisma.workoutSet.count()).toBe(1);
  });

  it("a plan the trainee changed meanwhile, and the second of two equal requests, give 409", async () => {
    const key = await seed();
    const [a, b] = await rows();
    const body = { planKey: key, name: "FBW", base: baseOf([a!, b!]), days: [{ ...dayOf(a!), exerciseIds: [e[3]!.id] }, dayOf(b!)] };
    const twice = await Promise.all([publish(body), publish(body)]);
    expect(twice.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await prisma.coachPlanNotice.count()).toBe(2);

    const fresh = await rows();
    await request(app).put(`/api/plans/${fresh[1]!.id}`).set(auth(client)).send({ exerciseIds: [e[0]!.id] });
    expect((await publish({ ...body, base: baseOf(fresh), days: [dayOf(fresh[0]!), dayOf(fresh[1]!)] })).status).toBe(409);
    expect(Object.keys((await state()).changedByClient)).toEqual([key]);
  });

  it("an error midway changes nothing", async () => {
    const key = await seed();
    const [a, b] = await rows();
    const real = PlanRepository.prototype.startNewVersion;
    let calls = 0;
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(PlanRepository.prototype, "startNewVersion").mockImplementation(function (this: PlanRepository, ...args) {
      if (++calls === 2) throw new Error("boom");
      return real.apply(this, args);
    });
    expect((await publish({ planKey: key, name: "Nowa", base: baseOf([a!, b!]), days: [{ ...dayOf(a!), exerciseIds: [e[3]!.id] }, dayOf(b!)] })).status).toBe(500);
    expect(calls).toBe(2);
    expect(await rows()).toEqual([a, b]);
    expect(await prisma.coachPlanNotice.count()).toBe(1);
  });

  it("refuses: nothing changed, a taken name, foreign exercises, foreign days, unknown plans, a one-day plan gaining days", async () => {
    const key = await seed();
    const list = await rows();
    const days = list.map(dayOf);
    const base = baseOf(list);
    const mine = await createTestExercise(coach.id, "Tajne trenera");
    const theirs = await prisma.workoutPlan.create({ data: { name: "Solo", creatorUserId: client.id, items: { create: [{ exerciseId: e[0]!.id, orderInPlan: 0 }] } } });
    const foreign = await prisma.workoutPlan.create({ data: { name: "Obcy", creatorUserId: stranger.id } });
    const cases: [object, number][] = [
      [{ planKey: key, name: "FBW", base, days }, 400],
      [{ planKey: key, name: "FBW", base, days: [{ ...days[0], exerciseIds: [mine.id] }, days[1]] }, 400],
      [{ planKey: key, name: "FBW", base, days: [{ ...days[0], alternatives: { [e[0]!.id]: [mine.id] } }, days[1]] }, 400],
      [{ planKey: key, name: "FBW", base, days: [...days, { id: foreign.id, dayName: "X", exerciseIds: [e[0]!.id] }] }, 400],
      [{ planKey: key, name: "FBW", base, days: [days[0], days[0]] }, 400],
      [{ planKey: key, name: "FBW", base, days: [] }, 400],
      [{ planKey: foreign.id, name: "Obcy", base: [], days: [{ id: foreign.id, dayName: null, exerciseIds: [e[0]!.id] }] }, 404],
      [{ planKey: null, name: "FBW", base: [], days: [{ id: null, dayName: "A", exerciseIds: [e[0]!.id] }] }, 400],
      [{ planKey: theirs.id, name: "Solo", base: [{ id: theirs.id, updatedAt: theirs.updatedAt }], days: [{ id: theirs.id, dayName: "A", exerciseIds: [e[0]!.id] }, { id: null, dayName: "B", exerciseIds: [e[1]!.id] }] }, 400],
    ];
    for (const [body, status] of cases) expect((await publish(body)).status, JSON.stringify(body)).toBe(status);
    expect(await prisma.coachPlanNotice.count()).toBe(1);
    expect((await publish({ planKey: theirs.id, name: "Solo 2", base: [{ id: theirs.id, updatedAt: theirs.updatedAt }], days: [{ id: theirs.id, dayName: null, exerciseIds: [e[1]!.id] }] })).status).toBe(200);
  });

  it("the notice names the plan's former name next to other changes", async () => {
    const key = await seed();
    const [a, b] = await rows();
    await publish({ planKey: key, name: "Siła", base: baseOf([a!, b!]), days: [{ ...dayOf(a!), exerciseIds: [e[3]!.id] }, dayOf(b!)] });
    const [notice] = (await get(client, "/me")).body.data.notices;
    expect(notice).toMatchObject({ planName: "Siła", version: 2, changes: { planRenamedFrom: "FBW" } });
  });

  it("a deleted exercise left among the alternatives is no change of the coach", async () => {
    const key = await seed();
    const [a] = await rows();
    await prisma.workoutPlanItem.updateMany({ where: { planId: a!.id, exerciseId: e[0]!.id }, data: { alternativeExerciseIds: [uuid()] } });
    const now = await rows();
    await publish({ planKey: key, name: "FBW", base: baseOf(now), days: [dayOf(now[0]!), { ...dayOf(now[1]!), exerciseIds: [e[3]!.id] }] });
    const [notice] = (await get(client, "/me")).body.data.notices;
    expect(notice.changes.days.map((d: { name: string }) => d.name)).toEqual(["B"]);
  });

  it("a plan without a saved version keeps its real name in the history when it is renamed and changed", async () => {
    const solo = await prisma.workoutPlan.create({ data: { name: "Solo", creatorUserId: client.id, items: { create: [{ exerciseId: e[0]!.id, orderInPlan: 0 }] } } });
    const r = await publish({ planKey: solo.id, name: "Solo 2", base: [{ id: solo.id, updatedAt: solo.updatedAt }], days: [{ id: solo.id, dayName: null, exerciseIds: [e[1]!.id] }] });
    expect(r.status).toBe(200);
    const versions = await prisma.workoutPlanVersion.findMany({ where: { planId: solo.id }, orderBy: { version: "asc" } });
    expect(versions.map((v) => v.name)).toEqual(["Solo", "Solo 2"]);
  });

  it("the active plan cannot be deleted, another can; activating another leaves a notice", async () => {
    const key = await seed({ activate: true });
    expect((await del(coach, `${url()}/${key}`)).status).toBe(409);
    const second = await publish({ planKey: null, name: "PPL", base: [], days: [{ id: null, dayName: "Push", exerciseIds: [e[0]!.id] }] });
    expect((await post(coach, `/clients/${client.id}/active-plan`, { planKey: second.body.data.planKey })).status).toBe(200);
    expect((await del(coach, `${url()}/${key}`)).status).toBe(204);
    expect((await rows()).map((p) => p.name)).toEqual(["PPL - Push"]);
    const { notices } = (await get(client, "/me")).body.data;
    expect(notices.map((n: { kind: string }) => n.kind)).toEqual(["DELETED", "ACTIVATED", "CREATED", "CREATED"]);
    expect(notices[1].activePlanName).toBe("PPL");
  });

  it("a stranger, the trainee's other side and an ended link cannot write", async () => {
    const key = await seed();
    const body = { planKey: null, name: "Hack", base: [], days: [{ id: null, dayName: "A", exerciseIds: [e[0]!.id] }] };
    expect((await publish(body, stranger)).status).toBe(403);
    expect((await post(client, `/clients/${coach.id}/plans/publish`, body)).status).toBe(403);
    await del(coach, `/links/${linkId}`);
    expect((await publish(body)).status).toBe(403);
    expect((await del(coach, `${url()}/${key}`)).status).toBe(403);
    expect((await post(coach, `/clients/${client.id}/active-plan`, { planKey: key })).status).toBe(403);
  });

  it("notices are read once, only by their owner", async () => {
    await seed();
    const [n] = (await get(client, "/me")).body.data.notices;
    await post(stranger, "/notices/seen", { ids: [n.id] });
    expect((await get(client, "/me")).body.data.notices).toHaveLength(1);
    expect((await post(client, "/notices/seen", { ids: [n.id] })).status).toBe(204);
    expect((await get(client, "/me")).body.data.notices).toEqual([]);
  });

  it("offline changes made before the coach's send lose, later ones win", async () => {
    const key = await seed({ activate: true });
    const [a] = await rows();
    const { createdAt } = await prisma.coachPlanNotice.findFirstOrThrow();
    const before = new Date(createdAt.getTime() - 60_000);
    const late = async (at: Date) => [
      (await push(client, "plan.update", { id: a!.id, exerciseIds: [e[3]!.id] }, at)).status,
      (await push(client, "plan.newVersion", { id: a!.id }, at)).status,
      (await push(client, "profile.setActivePlan", { id: client.id, planKey: null }, at)).status,
      (await push(client, "plan.delete", { id: a!.id }, at)).status,
    ];
    expect(await late(before)).toEqual(Array(4).fill("superseded"));
    expect((await rows())[0]).toEqual(a);
    expect((await state()).activePlanKey).toBe(key);
    expect(await late(new Date())).toEqual(Array(4).fill("applied"));
    expect((await rows()).map((p) => p.dayName)).toEqual(["B"]);
    expect((await state()).activePlanKey).toBeNull();
  });

  it("a deletion that lost to the coach's send gives the phone its workouts' plan back", async () => {
    await seed({ activate: true });
    const [a] = await rows();
    const w = await prisma.workout.create({ data: { userId: client.id, workoutDate: new Date(), status: "COMPLETED", workoutPlanId: a!.id } });
    const pull = (cursor?: string) =>
      request(app).get("/api/sync/pull").query(cursor ? { cursor } : {}).set(auth(client)).then((r) => r.body.data);
    let page = await pull();
    while (page.hasMore) page = await pull(page.nextCursor ?? page.cursor);
    const cursor = page.nextCursor ?? page.cursor;
    const { createdAt } = await prisma.coachPlanNotice.findFirstOrThrow();
    expect((await push(client, "plan.delete", { id: a!.id }, new Date(createdAt.getTime() - 60_000))).status).toBe("superseded");
    // The phone cleared workoutPlanId of its own rows when it deleted the plan.
    const after = await pull(cursor);
    expect(after.upserts.workouts).toMatchObject([{ id: w.id, workoutPlanId: a!.id }]);
  });

  it("a day added offline before the coach's send does not join the plan, nor bring a deleted one back", async () => {
    const key = await seed();
    const { createdAt } = await prisma.coachPlanNotice.findFirstOrThrow();
    const add = (at: Date) =>
      push(client, "plan.create", { id: uuid(), name: `Plan - ${uuid()}`, exerciseIds: [e[0]!.id], isPublic: false, programId: key, programName: "Plan", dayName: "C", dayOrder: 9 }, at);
    const before = new Date(createdAt.getTime() - 60_000);
    expect(await add(before)).toMatchObject({ status: "rejected", code: "conflict" });
    expect((await add(new Date())).status).toBe("applied");
    expect((await del(coach, `/clients/${client.id}/plans/${key}`)).status).toBe(204);
    expect(await add(before)).toMatchObject({ status: "rejected", code: "conflict" });
    expect(await rows()).toHaveLength(0);
  });

  it("a day copied offline before the coach's send does not join the plan, nor bring a deleted one back", async () => {
    const key = await seed();
    const { createdAt } = await prisma.coachPlanNotice.findFirstOrThrow();
    const before = new Date(createdAt.getTime() - 60_000);
    const source = await prisma.workoutPlan.create({ data: { name: "Wbudowany - C", isPublic: true, programId: uuid(), programName: "Wbudowany", dayName: "C", items: { create: [{ exerciseId: e[0]!.id, orderInPlan: 0 }] } } });
    const copy = (at: Date) => push(client, "plan.duplicate", { id: uuid(), sourceId: source.id, name: `Plan - ${uuid()}`, programId: key, programName: "Plan" }, at);
    expect(await copy(before)).toMatchObject({ status: "rejected", code: "conflict" });
    expect((await copy(new Date())).status).toBe("applied");
    expect((await del(coach, `/clients/${client.id}/plans/${key}`)).status).toBe(204);
    expect(await copy(before)).toMatchObject({ status: "rejected", code: "conflict" });
    expect(await rows()).toHaveLength(0);
  });

  it("an offline choice of a plan that is gone leaves the active plan alone", async () => {
    const key = await seed();
    expect((await push(client, "profile.setActivePlan", { id: client.id, planKey: key }, new Date())).status).toBe("applied");
    expect((await push(client, "profile.setActivePlan", { id: client.id, planKey: uuid() }, new Date())).status).toBe("superseded");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: client.id } })).activePlanKey).toBe(key);
    expect((await push(client, "profile.setActivePlan", { id: client.id, planKey: null }, new Date())).status).toBe("applied");
  });

  it("the trainee's save in the PWA waits for a running send instead of mixing with it", async () => {
    const key = await seed();
    const [a] = await rows();
    let release!: () => void;
    let locked!: () => void;
    const held = new Promise<void>((r) => (release = r));
    const ready = new Promise<void>((r) => (locked = r));
    const send = runInUserTx(client.id, async () => {
      locked();
      await held;
    });
    await ready;
    let done = false;
    const save = request(app).put(`/api/plans/${a!.id}`).set(auth(client)).send({ exerciseIds: [e[3]!.id] }).then((r) => ((done = true), r.status));
    await new Promise((r) => setTimeout(r, 300));
    expect(done).toBe(false);
    release();
    await send;
    expect(await save).toBe(200);
    expect(key).toBeTruthy();
  });

  it("a public plan stays public after the coach's change", async () => {
    await seed();
    const [a] = await rows();
    await prisma.workoutPlan.update({ where: { id: a!.id }, data: { isPublic: true } });
    const now = await rows();
    const day = (r: (typeof now)[number], ids: string[]) => ({ id: r.id, dayName: r.dayName, exerciseIds: ids });
    const res = await post(coach, `/clients/${client.id}/plans/publish`, {
      planKey: a!.programId, name: a!.programName, base: now.map((r) => ({ id: r.id, updatedAt: r.updatedAt })),
      days: now.map((r) => day(r, [e[3]!.id])),
    });
    expect(res.status).toBe(200);
    expect((await prisma.workoutPlan.findUniqueOrThrow({ where: { id: a!.id } })).isPublic).toBe(true);
  });
});

describe("the trainee's progress", () => {
  const workout = async (over: object = {}) => {
    const exercise = await createTestExercise(null, `Podciąganie ${uuid()}`);
    const gym = await prisma.gym.create({ data: { name: "Tajna siłownia", creatorUserId: client.id } });
    return prisma.workout.create({
      data: {
        userId: client.id, status: "COMPLETED", workoutName: "Dzień A", workoutDate: new Date("2026-12-20T10:00:00.000Z"), durationSeconds: 3600,
        gymName: "Tajna siłownia", gymId: gym.id, location: "Tajny adres", workoutNotes: "Tajna notatka",
        items: { create: [{ exerciseId: exercise.id, orderInWorkout: 1, notes: "Tajna notatka", previousNote: "Tajna notatka", sets: { create: [{ setNumber: 2, weight: 42.5, repetitions: 6 }, { setNumber: 1, weight: 40, repetitions: 8 }] } }] },
        ...over,
      },
    });
  };

  it("holds completed workouts with sets, newest first, and nothing private", async () => {
    await link();
    const older = await workout({ workoutDate: new Date("2026-12-10T10:00:00.000Z") });
    const newer = await workout();
    await workout({ status: "DRAFT" });

    const answer = await get(coach, `/clients/${client.id}/workouts`);
    expect(answer.status).toBe(200);
    const { workouts } = answer.body.data;
    expect(workouts.map((w: { id: string }) => w.id)).toEqual([newer.id, older.id]);
    expect(workouts[0]).toMatchObject({
      status: "COMPLETED", workoutName: "Dzień A", durationSeconds: 3600,
      items: [{ orderInWorkout: 1, sets: [{ setNumber: 1, weight: "40", repetitions: 8 }, { setNumber: 2, weight: "42.5", repetitions: 6 }] }],
    });
    expect(Object.keys(workouts[0].items[0].exercise).sort()).toEqual(["equipment", "id", "muscleGroups", "muscles", "name", "primaryMuscleGroups", "primaryMuscles"]);
    const text = JSON.stringify(answer.body);
    for (const secret of ["Tajn", client.email, "gym", "otes", "location"]) expect(text).not.toContain(secret);
  });

  it("is closed to a stranger, before consent and after the end", async () => {
    await workout();
    expect((await get(coach, `/clients/${client.id}/workouts`)).status).toBe(403);
    const id = await link();
    expect((await get(stranger, `/clients/${client.id}/workouts`)).status).toBe(403);
    expect((await get(client, `/clients/${coach.id}/workouts`)).status).toBe(403);
    expect((await get(coach, `/clients/nie-uuid/workouts`)).status).toBe(400);
    await del(client, `/links/${id}`);
    expect((await get(coach, `/clients/${client.id}/workouts`)).status).toBe(403);
  });
});
