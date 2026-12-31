import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";
import { ownMachineId } from "./gymMachine.service.js";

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

  it("the named ordinary machine is sent only when asked for, and no item can be put on it (ADR 165)", async () => {
    const exercise = await createTestExercise(null);
    const created = await post(user, { gymId, name: "Brama wąska", ordinary: true, station: "cable" });
    expect(created.body.data).toMatchObject({ ordinary: true, station: "cable", exerciseIds: [], thumb: null });
    const { id } = created.body.data;
    expect((await get(user)).body.data).toEqual([]);
    expect((await request(app).get("/api/gym-machines?ordinary=1").set(auth(user))).body.data).toHaveLength(1);
    expect((await patch(user, id, { exerciseIds: [exercise.id, exercise.id] })).body.data).toMatchObject({ name: "Brama wąska", exerciseIds: [exercise.id] });
    expect((await patch(user, id, { exerciseIds: ["x"] })).status).toBe(400);
    expect(await ownMachineId(user.id, id)).toBeNull();

    const pull = async (query: string) => (await request(app).get(`/api/sync/pull${query}`).set(auth(user))).body.data;
    expect((await pull("")).upserts.gymMachines).toEqual([]);
    const known = await pull("?ordinaryMachines=1");
    expect(known.upserts.gymMachines).toMatchObject([{ id, ordinary: true, exerciseIds: [exercise.id] }]);
  });

  it("a photo belongs to one own machine, with a small one in the list; it goes with the machine (ADR 165)", async () => {
    const { id } = (await post(user, { gymId, name: "Brama" })).body.data;
    const url = `/api/gym-machines/${id}/photo`;
    const put = (u: User, body: object) => request(app).put(url).set(auth(u)).send(body);
    const JPEG = "/9j/4AAQSkZJRg==";
    expect((await request(app).get(url).set(auth(user))).body.data).toBeNull();
    expect((await put(user, { image: JPEG, thumb: "nie jpeg" })).status).toBe(400);
    expect((await put(user, { image: JPEG, thumb: `/9j/${"A".repeat(24_000)}` })).status).toBe(400);
    expect((await put(other, { image: JPEG, thumb: JPEG })).status).toBe(404);
    expect((await put(user, { image: JPEG, thumb: JPEG })).body.data).toMatchObject({ id, thumb: JPEG });
    expect((await request(app).get(url).set(auth(user))).body.data.image).toBe(JPEG);
    expect((await request(app).get(url).set(auth(other))).status).toBe(404);
    expect((await get(user)).body.data[0].thumb).toBe(JPEG);
    expect((await request(app).delete(url).set(auth(user))).body.data.thumb).toBeNull();
    expect(await prisma.gymMachinePhoto.count()).toBe(0);
    await put(user, { image: JPEG, thumb: JPEG });
    await del(user, id);
    expect(await prisma.gymMachinePhoto.count()).toBe(0);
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
