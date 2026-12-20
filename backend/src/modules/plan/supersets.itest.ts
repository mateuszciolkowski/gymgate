import { randomUUID as uuid } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Supersets (#341): plan items and workout items carry `supersetGroup` over REST, sync push and pull. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const auth = (u: User) => ({ Authorization: `Bearer ${tokenFor(u)}` });
const iso = (offsetMs = 0) => new Date(Date.now() + offsetMs).toISOString();
const op = (type: string, fields: Record<string, unknown>, at = iso(-1000)) => ({ opId: uuid(), type, at, ...fields });
const groupsOf = async (planId: string) =>
  Object.fromEntries(
    (await prisma.workoutPlanItem.findMany({ where: { planId } })).map((i) => [i.exerciseId, i.supersetGroup]),
  );

describe("supersets", () => {
  let user: User;

  beforeEach(async () => {
    await resetDb();
    user = await createTestUser();
  });

  it("REST plans: create with a pair, keep it when an update omits supersetGroups, clear it with {}", async () => {
    const [a, b, c] = [await createTestExercise(user.id, "A"), await createTestExercise(user.id, "B"), await createTestExercise(user.id, "C")];
    const created = await request(app)
      .post("/api/plans")
      .set(auth(user))
      .send({ name: "FBW", exerciseIds: [a.id, b.id, c.id], supersetGroups: { [a.id]: "g1", [b.id]: "g1" } });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const planId = created.body.data.id as string;
    expect(created.body.data.items.map((i: { supersetGroup: string | null }) => i.supersetGroup)).toEqual(["g1", "g1", null]);

    // An older build sends only exerciseIds: the exercises that stay keep their group.
    await request(app).put(`/api/plans/${planId}`).set(auth(user)).send({ exerciseIds: [a.id, b.id, c.id], name: "FBW 2" });
    expect(await groupsOf(planId)).toEqual({ [a.id]: "g1", [b.id]: "g1", [c.id]: null });

    const cleared = await request(app).put(`/api/plans/${planId}`).set(auth(user)).send({ supersetGroups: {} });
    expect(cleared.status).toBe(200);
    expect(await groupsOf(planId)).toEqual({ [a.id]: null, [b.id]: null, [c.id]: null });
  });

  it("REST plans: a group of one or three exercises, or outside the plan, is rejected", async () => {
    const [a, b, c] = [await createTestExercise(user.id, "A"), await createTestExercise(user.id, "B"), await createTestExercise(user.id, "C")];
    const post = (supersetGroups: Record<string, string>) =>
      request(app).post("/api/plans").set(auth(user)).send({ name: "Zły", exerciseIds: [a.id, b.id], supersetGroups });
    expect((await post({ [a.id]: "g" })).status).toBe(400);
    expect((await post({ [a.id]: "g", [b.id]: "g", [c.id]: "g" })).status).toBe(400);
    expect((await post({ [a.id]: "g", [c.id]: "g" })).status).toBe(400);
  });

  it("REST workout items: add with a group, unlink with null, a notes-only update keeps it", async () => {
    const ex = await createTestExercise(null);
    const w = (await request(app).post("/api/workouts").set(auth(user)).send({})).body.data as { id: string };
    const added = await request(app).post(`/api/workouts/${w.id}/exercises`).set(auth(user)).send({ exerciseId: ex.id, supersetGroup: "s1" });
    expect(added.status, JSON.stringify(added.body)).toBe(201);
    expect(added.body.data).toMatchObject({ supersetGroup: "s1" });
    const patch = (body: object) => request(app).patch(`/api/workouts/items/${added.body.data.id}`).set(auth(user)).send(body);
    expect((await patch({ notes: "ok" })).body.data).toMatchObject({ supersetGroup: "s1" });
    expect((await patch({ supersetGroup: null })).body.data).toMatchObject({ supersetGroup: null });
    expect((await patch({ supersetGroup: "" })).status).toBe(400);
  });

  it("sync push writes both, pull returns both", async () => {
    const [a, b] = [await createTestExercise(user.id, "A"), await createTestExercise(user.id, "B")];
    const planId = uuid();
    const workoutId = uuid();
    const [i1, i2] = [uuid(), uuid()];
    const res = await request(app)
      .post("/api/sync/push")
      .set(auth(user))
      .send({
        deviceId: "d",
        ops: [
          op("plan.create", { id: planId, name: "Para", exerciseIds: [a.id, b.id], supersetGroups: { [a.id]: "p", [b.id]: "p" } }, iso(-5000)),
          op("workout.create", { id: workoutId, workoutDate: iso(-4000), startedAt: iso(-4000) }, iso(-4000)),
          op("item.add", { id: i1, workoutId, exerciseId: a.id, orderInWorkout: 1, supersetGroup: "p" }, iso(-3000)),
          op("item.add", { id: i2, workoutId, exerciseId: b.id, orderInWorkout: 2, supersetGroup: "p" }, iso(-3000)),
          op("item.update", { id: i2, supersetGroup: null }, iso(-2000)),
          op("plan.update", { id: planId, supersetGroups: {} }, iso(-1000)),
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.data.results.map((r: { status: string }) => r.status)).toEqual(Array(6).fill("applied"));

    const pull = await request(app).get("/api/sync/pull").set(auth(user));
    const items = pull.body.data.upserts.workoutItems as Array<{ id: string; supersetGroup: string | null }>;
    expect(items.find((i) => i.id === i1)?.supersetGroup).toBe("p");
    expect(items.find((i) => i.id === i2)?.supersetGroup).toBe(null);
    const plan = (pull.body.data.upserts.plans as Array<{ id: string; items: Array<{ supersetGroup: string | null }> }>).find((p) => p.id === planId);
    expect(plan?.items.map((i) => i.supersetGroup)).toEqual([null, null]);
  });

  it("an older build's item.update with notes only keeps the group", async () => {
    const ex = await createTestExercise(null);
    const w = (await request(app).post("/api/workouts").set(auth(user)).send({})).body.data as { id: string };
    const added = await request(app).post(`/api/workouts/${w.id}/exercises`).set(auth(user)).send({ exerciseId: ex.id, supersetGroup: "s1" });
    const res = await request(app)
      .post("/api/sync/push")
      .set(auth(user))
      .send({ deviceId: "d", ops: [op("item.update", { id: added.body.data.id, notes: "x" }, iso(1000))] });
    expect(res.body.data.results[0].status).toBe("applied");
    expect((await prisma.workoutItem.findUnique({ where: { id: added.body.data.id } }))?.supersetGroup).toBe("s1");
  });
});
