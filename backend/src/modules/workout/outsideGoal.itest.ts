import { randomUUID as uuid } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Workouts outside the weekly goal (#611, ADR 125): the value goes plan -> workout, over REST and over sync. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;

describe("outsideGoal", () => {
  let user: User;
  let exerciseId: string;

  const auth = () => ({ Authorization: `Bearer ${tokenFor(user)}` });
  const createPlan = async (body: object) =>
    (await request(app).post("/api/plans").set(auth()).send({ exerciseIds: [exerciseId], isPublic: false, ...body }).expect(201)).body.data;
  const putPlan = (id: string, body: object) => request(app).put(`/api/plans/${id}`).set(auth()).send(body).expect(200);
  const patch = async (id: string, body: object) => (await request(app).patch(`/api/workouts/${id}`).set(auth()).send(body).expect(200)).body.data;
  /** Starts a workout and finishes it, so that the next one is a new one. */
  const train = async (body: object = {}) => {
    const w = (await request(app).post("/api/workouts").set(auth()).send(body).expect(201)).body.data;
    await patch(w.id, { status: "COMPLETED" });
    return w;
  };
  const push = async (...ops: object[]) => {
    const at = new Date().toISOString();
    const res = await request(app).post("/api/sync/push").set(auth()).send({ deviceId: "d", ops: ops.map((o) => ({ opId: uuid(), at, ...o })) }).expect(200);
    return res.body.data.results.map((r: { status: string }) => r.status);
  };
  const pull = async (query = "") => (await request(app).get(`/api/sync/pull${query}`).set(auth()).expect(200)).body.data;
  const flags = async (programId: string) =>
    (await prisma.workoutPlan.findMany({ where: { programId }, orderBy: { dayOrder: "asc" } })).map((p) => p.outsideGoal);

  beforeEach(async () => {
    await resetDb();
    user = await createTestUser();
    exerciseId = (await createTestExercise(null, "Brzuszki")).id;
  });

  it("a workout takes the plan's value at its start; a later change of the plan leaves it", async () => {
    const plan = await createPlan({ name: "Szybki brzuch" });
    expect(plan.outsideGoal).toBe(false);
    const before = await train({ workoutPlanId: plan.id });
    await putPlan(plan.id, { outsideGoal: true });
    await putPlan(plan.id, { name: "Brzuch 30 min" }); // omitted = unchanged
    const after = await train({ workoutPlanId: plan.id });
    const chosen = await train({ workoutPlanId: plan.id, outsideGoal: false });
    const empty = await train();
    const stored = await prisma.workout.findMany({ select: { id: true, outsideGoal: true } });
    expect(new Map(stored.map((w) => [w.id, w.outsideGoal]))).toEqual(
      new Map([[before.id, false], [after.id, true], [chosen.id, false], [empty.id, false]]),
    );
  });

  it("a single workout is changed by itself, also one without a plan; another edit keeps it", async () => {
    const w = await train();
    expect((await patch(w.id, { outsideGoal: true })).outsideGoal).toBe(true);
    expect((await patch(w.id, { workoutName: "Brzuch" })).outsideGoal).toBe(true);
    expect((await patch(w.id, { outsideGoal: false })).outsideGoal).toBe(false);
  });

  it("a plan with days has one value: set on one day, inherited by a new day, kept or chosen by a copy", async () => {
    const programId = uuid();
    const day = (dayName: string, dayOrder: number, extra: object = {}) => createPlan({ name: `Brzuch - ${dayName}`, programId, programName: "Brzuch", dayName, dayOrder, ...extra });
    const a = await day("A", 0);
    const b = await day("B", 1);
    await putPlan(a.id, { outsideGoal: true });
    expect(await flags(programId)).toEqual([true, true]);
    expect((await prisma.workoutPlan.findUniqueOrThrow({ where: { id: b.id } })).updatedAt.toISOString()).toBe(b.updatedAt);
    await day("C", 2);
    expect(await flags(programId)).toEqual([true, true, true]);

    const copy = async (body: object) => (await request(app).post(`/api/plans/${a.id}/duplicate`).set(auth()).send(body).expect(201)).body.data.outsideGoal;
    expect(await copy({ name: "Kopia 1" })).toBe(true);
    expect(await copy({ name: "Kopia 2", outsideGoal: false })).toBe(false);
  });

  it("sync: old builds send nothing and are right, new ones send it, and pull returns it on every changed row", async () => {
    const programId = uuid();
    const [a, b, w1, w2] = [uuid(), uuid(), uuid(), uuid()];
    const planOp = (id: string, dayName: string) => ({ type: "plan.create", id, name: `Brzuch - ${dayName}`, exerciseIds: [exerciseId], isPublic: false, programId, programName: "Brzuch", dayName, dayOrder: 0 });
    expect(await push(planOp(a, "A"), planOp(b, "B"))).toEqual(["applied", "applied"]);
    const { cursor } = await pull();
    const now = new Date().toISOString();
    expect(
      await push(
        { type: "plan.update", id: a, outsideGoal: true },
        { type: "workout.create", id: w1, workoutDate: now, startedAt: now, workoutPlanId: b },
        { type: "workout.create", id: w2, workoutDate: now, startedAt: now, workoutPlanId: b, outsideGoal: false },
        { type: "workout.update", id: w2, outsideGoal: true, at: new Date(Date.now() + 50).toISOString() },
      ),
    ).toEqual(["applied", "applied", "applied", "applied"]);
    const { upserts } = await pull(cursor ? `?cursor=${encodeURIComponent(cursor)}` : "");
    const got = (rows: { id: string; outsideGoal: boolean }[]) => Object.fromEntries(rows.map((r) => [r.id, r.outsideGoal]));
    expect(got(upserts.plans)).toEqual({ [a]: true, [b]: true });
    expect(got(upserts.workouts)).toEqual({ [w1]: true, [w2]: true });
  });

  it("the coach's week has only the workouts that count; the last workout and the history have all", async () => {
    const client = await createTestUser();
    await prisma.coachLink.create({ data: { coachUserId: user.id, clientUserId: client.id, status: "ACTIVE", expiresAt: new Date(Date.now() + 1e9) } });
    const [counted, extra] = [new Date(Date.now() - 3_600_000), new Date()];
    await prisma.workout.create({ data: { userId: client.id, workoutDate: counted, status: "COMPLETED" } });
    await prisma.workout.create({ data: { userId: client.id, workoutDate: extra, status: "COMPLETED", outsideGoal: true } });
    const [row] = (await request(app).get("/api/coach/clients").set(auth()).expect(200)).body.data.clients;
    expect(row.recentWorkouts).toEqual([counted.toISOString()]);
    expect(row.lastWorkoutAt).toBe(extra.toISOString());
    const { workouts } = (await request(app).get(`/api/coach/clients/${client.id}/workouts`).set(auth()).expect(200)).body.data;
    expect(workouts.map((w: { outsideGoal: boolean }) => w.outsideGoal)).toEqual([true, false]);
  });
});
