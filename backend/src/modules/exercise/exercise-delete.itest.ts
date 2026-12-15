import { randomUUID as uuid } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Deleting an exercise cascades into workout and plan items, so it is refused while other users use it. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const auth = (u: User) => ({ Authorization: `Bearer ${tokenFor(u)}` });

describe("exercise delete", () => {
  let admin: User;
  let other: User;
  beforeEach(async () => {
    await resetDb();
    admin = await createTestUser({ isAdmin: true });
    other = await createTestUser();
  });

  const useInWorkout = async (u: User, exerciseId: string) => {
    const workout = await prisma.workout.create({ data: { userId: u.id, workoutName: "Trening" } });
    await prisma.workoutItem.create({ data: { workoutId: workout.id, exerciseId, orderInWorkout: 0 } });
  };

  it("an admin cannot delete a global exercise another user trained with (REST 409, sync conflict)", async () => {
    const global = await createTestExercise(null);
    await useInWorkout(other, global.id);

    const rest = await request(app).delete(`/api/exercises/${global.id}`).set(auth(admin));
    expect(rest.status).toBe(409);

    const push = await request(app)
      .post("/api/sync/push")
      .set(auth(admin))
      .send({ deviceId: "d", ops: [{ opId: uuid(), type: "exercise.delete", at: new Date().toISOString(), id: global.id }] });
    expect(push.body.data.results[0]).toMatchObject({ status: "rejected", code: "conflict" });
    expect(await prisma.workoutItem.count({ where: { exerciseId: global.id } })).toBe(1);
  });

  it("an exercise used only in the deleter's own workouts is deleted with them", async () => {
    const mine = await createTestExercise(other.id, "Moje");
    await useInWorkout(other, mine.id);
    expect((await request(app).delete(`/api/exercises/${mine.id}`).set(auth(other))).status).toBe(204);
    expect(await prisma.exercise.count({ where: { id: mine.id } })).toBe(0);
  });
});
