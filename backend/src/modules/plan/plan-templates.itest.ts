import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Built-in plans are templates (#402, ADR 058): an audience, and a copy under the user's own name. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const auth = (u: User) => ({ Authorization: `Bearer ${tokenFor(u)}` });

describe("plan templates", () => {
  let user: User;
  let builtInId: string;

  beforeEach(async () => {
    await resetDb();
    user = await createTestUser();
    const e = await createTestExercise(null, "A");
    builtInId = (
      await prisma.workoutPlan.create({
        data: { name: "FBW Kobieta - Trening A", creatorUserId: null, isPublic: true, audience: "FEMALE", items: { create: [{ exerciseId: e.id, orderInPlan: 0 }] } },
      })
    ).id;
  });

  it("lists the audience of a built-in plan and pulls it", async () => {
    const list = await request(app).get("/api/plans?tab=builtin").set(auth(user));
    expect(list.body.data[0].audience).toBe("FEMALE");
    const pull = await request(app).get("/api/sync/pull").set(auth(user));
    expect(pull.body.data.upserts.plans.find((p: { id: string }) => p.id === builtInId).audience).toBe("FEMALE");
  });

  it("copies under the typed (trimmed) name; a taken name is 409; without a name it is '(kopia)'", async () => {
    const named = await request(app).post(`/api/plans/${builtInId}/duplicate`).set(auth(user)).send({ name: "  Mój FBW  " });
    expect(named.status).toBe(201);
    expect(named.body.data).toMatchObject({ name: "Mój FBW", creatorUserId: user.id, isPublic: false, audience: "FEMALE" }); // ADR 060

    const taken = await request(app).post(`/api/plans/${builtInId}/duplicate`).set(auth(user)).send({ name: "Mój FBW" });
    expect(taken.status).toBe(409);

    const plain = await request(app).post(`/api/plans/${builtInId}/duplicate`).set(auth(user));
    expect(plain.body.data.name).toBe("FBW Kobieta - Trening A (kopia)");
  });

  it("audience is set over REST and push, on built-in (admin) and own plans; a push without it keeps it (ADR 060)", async () => {
    const admin = await createTestUser({ isAdmin: true });
    const e = await createTestExercise(null, "B");
    const created = await request(app).post("/api/plans").set(auth(admin)).send({ name: "Nowy wbudowany", exerciseIds: [e.id], isGlobal: true, audience: "MALE" });
    expect(created.body.data).toMatchObject({ creatorUserId: null, audience: "MALE" });

    const own = await request(app).post("/api/plans").set(auth(user)).send({ name: "Mój plan", exerciseIds: [e.id], audience: "MALE" });
    expect(own.status).toBe(201);
    expect(own.body.data.audience).toBe("MALE");
    const changed = await request(app).put(`/api/plans/${own.body.data.id}`).set(auth(user)).send({ audience: "FEMALE" });
    expect(changed.body.data.audience).toBe("FEMALE");
    const kept = await request(app).put(`/api/plans/${own.body.data.id}`).set(auth(user)).send({ name: "Mój plan 2" });
    expect(kept.body.data.audience).toBe("FEMALE");

    const op = (fields: Record<string, unknown>) => ({ opId: crypto.randomUUID(), type: "plan.update", at: new Date().toISOString(), id: builtInId, ...fields });
    const push = (ops: unknown[]) => request(app).post("/api/sync/push").set(auth(admin)).send({ deviceId: "d1", ops });
    expect((await push([op({ audience: "UNISEX" })])).body.data.results[0].status).toBe("applied");
    expect((await prisma.workoutPlan.findUnique({ where: { id: builtInId } }))?.audience).toBe("UNISEX");
    await push([op({ name: "FBW Kobieta - Trening A2" })]);
    expect((await prisma.workoutPlan.findUnique({ where: { id: builtInId } }))?.audience).toBe("UNISEX");
  });
});
