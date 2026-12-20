import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** REST workout items carry the gym machine (#304): same result as sync push. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const auth = (u: User) => ({ Authorization: `Bearer ${tokenFor(u)}` });

describe("workout items with a gym machine", () => {
  let user: User;
  let other: User;
  let gymId: string;

  beforeEach(async () => {
    await resetDb();
    user = await createTestUser();
    other = await createTestUser();
    gymId = (await prisma.gym.create({ data: { name: "Wspólna" } })).id;
  });

  it("POST and PATCH accept and return gymMachineId and usualRatio; a foreign machine is dropped", async () => {
    const ex = await createTestExercise(null);
    const mine = await prisma.gymMachine.create({ data: { userId: user.id, gymId, name: "Brama" } });
    const foreign = await prisma.gymMachine.create({ data: { userId: other.id, gymId, name: "Cudza" } });
    const w = (await request(app).post("/api/workouts").set(auth(user)).send({})).body.data as { id: string };

    const added = await request(app)
      .post(`/api/workouts/${w.id}/exercises`)
      .set(auth(user))
      .send({ exerciseId: ex.id, gymMachineId: mine.id, usualRatio: true });
    expect(added.status, JSON.stringify(added.body)).toBe(201);
    expect(added.body.data).toMatchObject({ gymMachineId: mine.id, usualRatio: true });
    const itemId = added.body.data.id as string;

    const patch = (body: object) => request(app).patch(`/api/workouts/items/${itemId}`).set(auth(user)).send(body);

    const notesOnly = await patch({ notes: "ok" });
    expect(notesOnly.status).toBe(200);
    expect(notesOnly.body.data).toMatchObject({ notes: "ok", gymMachineId: mine.id, usualRatio: true });

    const cleared = await patch({ gymMachineId: foreign.id, usualRatio: false });
    expect(cleared.body.data).toMatchObject({ gymMachineId: null, usualRatio: false });

    expect((await patch({ usualRatio: "tak" })).status).toBe(400);
    expect((await patch({ gymMachineId: "nie-uuid" })).status).toBe(400);
  });

  it("an item added without the fields has no machine", async () => {
    const ex = await createTestExercise(null);
    const w = (await request(app).post("/api/workouts").set(auth(user)).send({})).body.data as { id: string };
    const added = await request(app).post(`/api/workouts/${w.id}/exercises`).set(auth(user)).send({ exerciseId: ex.id });
    expect(added.body.data).toMatchObject({ gymMachineId: null, usualRatio: false });
  });
});
