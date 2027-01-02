import { randomUUID as uuid } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Plan versions (ADR 046): a manual new version, edits correct the current one, workouts carry the version. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const auth = (u: User) => ({ Authorization: `Bearer ${tokenFor(u)}` });
const iso = (offsetMs = 0) => new Date(Date.now() + offsetMs).toISOString();
const op = (type: string, fields: Record<string, unknown>, at = iso(-1000)) => ({ opId: uuid(), type, at, ...fields });
const push = (u: User, ops: unknown[]) => request(app).post("/api/sync/push").set(auth(u)).send({ deviceId: "d", ops });
const versionsOf = async (planId: string) =>
  (await prisma.workoutPlanVersion.findMany({ where: { planId }, orderBy: { version: "asc" } })).map((v) => v.version);

describe("plan versions", () => {
  let user: User;
  let other: User;
  let a: { id: string };
  let b: { id: string };

  beforeEach(async () => {
    await resetDb();
    user = await createTestUser();
    other = await createTestUser();
    a = await createTestExercise(null, "A");
    b = await createTestExercise(null, "B");
  });

  const createPlan = async (u = user) => {
    const res = await request(app).post("/api/plans").set(auth(u)).send({ name: "Push day", exerciseIds: [a.id, b.id] });
    expect(res.status).toBe(201);
    return res.body.data.id as string;
  };

  it("a new plan is version 1; PUT edits correct the current version and add none (also for old builds)", async () => {
    const planId = await createPlan();
    expect((await prisma.workoutPlan.findUniqueOrThrow({ where: { id: planId } })).currentVersion).toBe(1);

    const put = await request(app).put(`/api/plans/${planId}`).set(auth(user)).send({ name: "Push day B", exerciseIds: [b.id, a.id] });
    expect(put.status).toBe(200);
    expect(put.body.data.currentVersion).toBe(1);
    const sync = await push(user, [op("plan.update", { id: planId, name: "Push day C" }, iso())]);
    expect(sync.body.data.results[0].status).toBe("applied");

    expect(await versionsOf(planId)).toEqual([1]);
    const row = await prisma.workoutPlanVersion.findFirstOrThrow({ where: { planId } });
    expect(row.name).toBe("Push day C");
    expect((row.exercises as { exerciseId: string }[]).map((e) => e.exerciseId)).toEqual([b.id, a.id]);
  });

  it("PUT with expectedUpdatedAt of an older copy is a 409 and changes nothing; without it, it saves (older clients) (ADR 182)", async () => {
    const planId = await createPlan();
    const put = (body: Record<string, unknown>) => request(app).put(`/api/plans/${planId}`).set(auth(user)).send(body);
    const loaded = (await request(app).get(`/api/plans/${planId}`).set(auth(user))).body.data.updatedAt as string;
    await new Promise((r) => setTimeout(r, 5));
    const first = await put({ name: "Push day B", expectedUpdatedAt: loaded });
    expect(first.status).toBe(200);
    const late = await put({ name: "Push day C", exerciseIds: [a.id], expectedUpdatedAt: loaded });
    expect([late.status, late.body.error]).toEqual([409, "Plan zmienił się w trakcie edycji"]);
    const row = await prisma.workoutPlan.findUniqueOrThrow({ where: { id: planId }, include: { items: true } });
    expect([row.name, row.items.length]).toEqual(["Push day B", 2]);
    expect((await put({ name: "Push day C", expectedUpdatedAt: first.body.data.updatedAt })).status).toBe(200);
    expect((await put({ name: "Push day D" })).status).toBe(200);
  });

  it("an exercise change is logged in the version's edits; a rename is not; GET history returns them (ADR 069)", async () => {
    const planId = await createPlan();
    await request(app).put(`/api/plans/${planId}`).set(auth(user)).send({ name: "Push day B" });
    let row = await prisma.workoutPlanVersion.findFirstOrThrow({ where: { planId } });
    expect(row.edits).toBeNull();
    await request(app).put(`/api/plans/${planId}`).set(auth(user)).send({ exerciseIds: [a.id] });
    row = await prisma.workoutPlanVersion.findFirstOrThrow({ where: { planId } });
    expect((row.edits as { exercises: { exerciseId: string }[] }[]).map((e) => e.exercises.map((x) => x.exerciseId))).toEqual([[a.id, b.id], [a.id]]);
    const history = await request(app).get(`/api/plans/${planId}/history`).set(auth(user));
    expect(history.body.data[0].edits).toHaveLength(2);
  });

  it("POST /api/plans/:id/versions starts N+1 with the present snapshot, then edits only touch N+1", async () => {
    const planId = await createPlan();
    const res = await request(app).post(`/api/plans/${planId}/versions`).set(auth(user));
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(res.body.data.currentVersion).toBe(2);
    expect(await versionsOf(planId)).toEqual([1, 2]);

    await request(app).put(`/api/plans/${planId}`).set(auth(user)).send({ exerciseIds: [a.id] });
    const [v1, v2] = await prisma.workoutPlanVersion.findMany({ where: { planId }, orderBy: { version: "asc" } });
    expect((v1!.exercises as unknown[]).length).toBe(2);
    expect((v2!.exercises as unknown[]).length).toBe(1);
  });

  it("only the owner (or an admin for a built-in plan) can start a version", async () => {
    const planId = await createPlan();
    expect((await request(app).post(`/api/plans/${planId}/versions`).set(auth(other))).status).toBe(403);
    expect((await request(app).post(`/api/plans/${uuid()}/versions`).set(auth(user))).status).toBe(404);
    expect((await prisma.workoutPlan.findUniqueOrThrow({ where: { id: planId } })).currentVersion).toBe(1);
  });

  it("plan.newVersion over sync: applied, duplicate opId is not applied twice, foreign plan is rejected", async () => {
    const planId = await createPlan();
    const newVersion = op("plan.newVersion", { id: planId });
    expect((await push(user, [newVersion])).body.data.results[0].status).toBe("applied");
    expect((await push(user, [newVersion])).body.data.results[0].status).toBe("duplicate");
    expect((await prisma.workoutPlan.findUniqueOrThrow({ where: { id: planId } })).currentVersion).toBe(2);

    const foreign = (await push(other, [op("plan.newVersion", { id: planId })])).body.data.results[0];
    expect(foreign).toMatchObject({ status: "rejected", code: "forbidden" });
  });

  it("a workout started from a plan stores the plan's current version (REST and push, explicit or filled in)", async () => {
    const planId = await createPlan();
    await request(app).post(`/api/plans/${planId}/versions`).set(auth(user));

    const rest = await request(app).post("/api/workouts").set(auth(user)).send({ workoutPlanId: planId });
    expect(rest.status, JSON.stringify(rest.body)).toBe(201);
    expect((await prisma.workout.findUniqueOrThrow({ where: { id: rest.body.data.id } })).workoutPlanVersion).toBe(2);

    const wid = uuid();
    const when = iso(-60_000);
    await push(user, [op("workout.create", { id: wid, workoutDate: when, startedAt: when, workoutPlanId: planId }, when)]);
    expect((await prisma.workout.findUniqueOrThrow({ where: { id: wid } })).workoutPlanVersion).toBe(2);

    const wid2 = uuid();
    await push(user, [op("workout.create", { id: wid2, workoutDate: when, startedAt: when, workoutPlanId: planId, workoutPlanVersion: 1 }, when)]);
    expect((await prisma.workout.findUniqueOrThrow({ where: { id: wid2 } })).workoutPlanVersion).toBe(1);

    const noPlan = await request(app).post("/api/workouts").set(auth(other)).send({ workoutName: "Bez planu" });
    expect((await prisma.workout.findUniqueOrThrow({ where: { id: noPlan.body.data.id } })).workoutPlanVersion).toBeNull();
  });

  it("pull returns currentVersion on plans and workoutPlanVersion on workouts", async () => {
    const planId = await createPlan();
    await request(app).post(`/api/plans/${planId}/versions`).set(auth(user));
    const wid = uuid();
    const when = iso(-60_000);
    await push(user, [op("workout.create", { id: wid, workoutDate: when, startedAt: when, workoutPlanId: planId }, when)]);

    const pull = await request(app).get("/api/sync/pull").set(auth(user));
    expect(pull.status).toBe(200);
    const { plans, workouts } = pull.body.data.upserts;
    expect(plans.find((p: { id: string }) => p.id === planId).currentVersion).toBe(2);
    expect(workouts.find((w: { id: string }) => w.id === wid).workoutPlanVersion).toBe(2);
  });

  it("history lists versions newest first with the current one marked and workouts per version", async () => {
    const planId = await createPlan();
    const done = async (version: number | null, name: string, date: string) => {
      const w = await prisma.workout.create({
        data: { userId: user.id, workoutPlanId: planId, workoutPlanVersion: version, workoutName: name, workoutDate: new Date(date), status: "COMPLETED" },
      });
      const item = await prisma.workoutItem.create({ data: { workoutId: w.id, exerciseId: a.id, orderInWorkout: 1 } });
      await prisma.workoutSet.createMany({ data: [1, 2].map((n) => ({ itemId: item.id, setNumber: n, weight: 50, repetitions: 5 })) });
    };
    await done(1, "Na v1", "2020-01-01T10:00:00Z");
    await request(app).post(`/api/plans/${planId}/versions`).set(auth(user));
    await done(2, "Na v2", new Date().toISOString());
    await done(null, "Stary, bez wersji", new Date().toISOString()); // derived: created after v2 -> v2

    const history = (await request(app).get(`/api/plans/${planId}/history`).set(auth(user))).body.data;
    expect(history.map((v: { version: number; isCurrent: boolean }) => [v.version, v.isCurrent])).toEqual([[2, true], [1, false]]);
    expect(history[0].workouts.map((w: { workoutName: string }) => w.workoutName).sort()).toEqual(["Na v2", "Stary, bez wersji"]);
    expect(history[0].workouts[0].setCount).toBe(2);
    expect(history[1].workouts.map((w: { workoutName: string }) => w.workoutName)).toEqual(["Na v1"]);
  });
});
