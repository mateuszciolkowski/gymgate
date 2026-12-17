import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Gym machines (#304) on a real database: ownership, idempotent create, cascade and SetNull. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const auth = (u: User) => ({ Authorization: `Bearer ${tokenFor(u)}` });
const get = (u: User) => request(app).get("/api/gym-machines").set(auth(u));
const post = (u: User, body: object) => request(app).post("/api/gym-machines").set(auth(u)).send(body);
const patch = (u: User, id: string, body: object) => request(app).patch(`/api/gym-machines/${id}`).set(auth(u)).send(body);
const del = (u: User, id: string) => request(app).delete(`/api/gym-machines/${id}`).set(auth(u));

describe("gym machines", () => {
  let user: User;
  let other: User;
  let gymId: string;

  beforeEach(async () => {
    await resetDb();
    user = await createTestUser();
    other = await createTestUser();
    gymId = (await prisma.gym.create({ data: { name: "Wspólna" } })).id;
  });

  it("creates a trimmed machine, a retry with the same id gives one, a foreign id is refused", async () => {
    const created = await post(user, { gymId, name: " Brama wąska " });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ gymId, name: "Brama wąska", userId: user.id });
    const id = created.body.data.id;
    expect((await post(user, { id, gymId, name: "Brama wąska" })).body.data.id).toBe(id);
    expect(await prisma.gymMachine.count()).toBe(1);
    expect((await post(other, { id, gymId, name: "X" })).status).toBe(403);
    expect((await post(user, { gymId, name: "" })).status).toBe(400);
  });

  it("a gym the user cannot see is not found", async () => {
    const hidden = await prisma.gym.create({ data: { name: "Cudza", creatorUserId: other.id } });
    expect((await post(user, { gymId: hidden.id, name: "X" })).status).toBe(404);
  });

  it("user B cannot list, patch or delete A's machine", async () => {
    const own = (await post(user, { gymId, name: "Brama" })).body.data;
    expect((await get(other)).body.data).toEqual([]);
    expect((await get(user)).body.data).toHaveLength(1);
    expect((await patch(other, own.id, { name: "Z" })).status).toBe(404);
    expect((await del(other, own.id)).status).toBe(404);
    expect((await patch(user, own.id, { name: "Szeroka" })).body.data.name).toBe("Szeroka");
  });

  it("deleting a machine unlinks its items; deleting the gym deletes its machines", async () => {
    const machine = (await post(user, { gymId, name: "Brama" })).body.data;
    const exercise = await createTestExercise(null);
    const workout = await prisma.workout.create({ data: { userId: user.id, workoutName: "T" } });
    const item = await prisma.workoutItem.create({
      data: { workoutId: workout.id, exerciseId: exercise.id, orderInWorkout: 0, gymMachineId: machine.id },
    });
    expect((await del(user, machine.id)).status).toBe(204);
    expect((await prisma.workoutItem.findUniqueOrThrow({ where: { id: item.id } })).gymMachineId).toBeNull();

    await post(user, { gymId, name: "Druga" });
    await prisma.gym.delete({ where: { id: gymId } });
    expect(await prisma.gymMachine.count()).toBe(0);
  });
});
