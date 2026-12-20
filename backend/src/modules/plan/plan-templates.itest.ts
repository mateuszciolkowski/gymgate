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
    expect(named.body.data).toMatchObject({ name: "Mój FBW", creatorUserId: user.id, isPublic: false, audience: null });

    const taken = await request(app).post(`/api/plans/${builtInId}/duplicate`).set(auth(user)).send({ name: "Mój FBW" });
    expect(taken.status).toBe(409);

    const plain = await request(app).post(`/api/plans/${builtInId}/duplicate`).set(auth(user));
    expect(plain.body.data.name).toBe("FBW Kobieta - Trening A (kopia)");
  });
});
