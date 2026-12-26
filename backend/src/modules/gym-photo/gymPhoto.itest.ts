import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";
import { MAX_IMAGE_CHARS } from "./gymPhoto.schema.js";

/** Own photos per exercise and gym (#502) on a real database. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const auth = (u: User) => ({ Authorization: `Bearer ${tokenFor(u)}` });
const JPEG = "/9j/4AAQSkZJRg==";

describe("gym photos", () => {
  let user: User;
  let other: User;
  let url: string;
  let gymId: string;
  let exerciseId: string;
  const get = (u: User, path = url) => request(app).get(path).set(auth(u));
  const put = (u: User, image: string, path = url) => request(app).put(path).set(auth(u)).send({ image });

  beforeEach(async () => {
    await resetDb();
    user = await createTestUser();
    other = await createTestUser();
    gymId = (await prisma.gym.create({ data: { name: "Wspólna" } })).id;
    exerciseId = (await createTestExercise(null)).id;
    url = `/api/gym-photos/${exerciseId}/${gymId}`;
  });

  it("is saved, replaced and deleted, one per exercise and gym", async () => {
    expect((await get(user)).body).toEqual({ success: true, data: null });
    expect((await put(user, JPEG)).body.data.image).toBe(JPEG);
    expect((await put(user, `${JPEG.slice(0, -2)}AA`)).status).toBe(200);
    expect((await get(user)).body.data.image).toBe(`${JPEG.slice(0, -2)}AA`);
    expect(await prisma.exerciseGymPhoto.count()).toBe(1);
    expect((await request(app).delete(url).set(auth(user))).status).toBe(204);
    expect((await get(user)).body.data).toBeNull();
  });

  it("stays with its owner and its gym", async () => {
    await put(user, JPEG);
    expect((await get(other)).body.data).toBeNull();
    expect((await request(app).delete(url).set(auth(other))).status).toBe(204);
    expect((await get(user)).body.data.image).toBe(JPEG);
    const second = await prisma.gym.create({ data: { name: "Druga" } });
    expect((await get(user, `/api/gym-photos/${exerciseId}/${second.id}`)).body.data).toBeNull();
    expect((await request(app).get(url)).status).toBe(401);
  });

  it("refuses what is not a small JPEG", async () => {
    for (const bad of ["iVBORw0KGgo=", "<svg/>", "", `/9j/${"A".repeat(MAX_IMAGE_CHARS)}`]) expect((await put(user, bad)).status).toBe(400);
    expect(await prisma.exerciseGymPhoto.count()).toBe(0);
  });

  it("another person's exercise or private gym is not found, unless the user trained the exercise", async () => {
    const foreign = await createTestExercise(other.id, "Cudze");
    const path = `/api/gym-photos/${foreign.id}/${gymId}`;
    expect((await put(user, JPEG, path)).status).toBe(404);
    const workout = await prisma.workout.create({ data: { userId: user.id, workoutName: "T" } });
    await prisma.workoutItem.create({ data: { workoutId: workout.id, exerciseId: foreign.id, orderInWorkout: 0 } });
    expect((await put(user, JPEG, path)).status).toBe(200);
    const hidden = await prisma.gym.create({ data: { name: "Cudza", creatorUserId: other.id } });
    expect((await put(user, JPEG, `/api/gym-photos/${exerciseId}/${hidden.id}`)).status).toBe(404);
  });

  it("is in the account export", async () => {
    await put(user, JPEG);
    const exported = await request(app).get("/api/auth/export").set(auth(user));
    expect(JSON.stringify(exported.body)).toContain(JPEG);
  });

  it("goes with the account", async () => {
    await put(user, JPEG);
    await prisma.user.delete({ where: { id: user.id } });
    expect(await prisma.exerciseGymPhoto.count()).toBe(0);
  });
});
