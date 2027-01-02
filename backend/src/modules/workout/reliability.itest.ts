import { randomUUID as uuid } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTestExercise, createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** REST hardening from the reliability audit: parsed input, error mapping, active pointer, visibility. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const auth = (u: User) => ({ Authorization: `Bearer ${tokenFor(u)}` });

describe("REST reliability", () => {
  let user: User;
  let other: User;

  beforeEach(async () => {
    await resetDb();
    user = await createTestUser();
    other = await createTestUser();
  });

  const post = (path: string, body: object = {}) => request(app).post(path).set(auth(user)).send(body);
  const patch = (path: string, body: object) => request(app).patch(path).set(auth(user)).send(body);

  it("nieznane klucze body nie trafiają do Prismy (brak zapisu do cudzego planu)", async () => {
    const plan = await prisma.workoutPlan.create({ data: { name: "Cudzy plan", creatorUserId: other.id } });
    const res = await post("/api/exercises", {
      name: "Moje",
      muscleGroups: ["CHEST"],
      planItems: { create: { planId: plan.id, orderInPlan: 0 } },
    });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(await prisma.workoutPlanItem.count({ where: { planId: plan.id } })).toBe(0);
  });

  it("edycja ukończonego treningu nie czyści wskaźnika aktywnego treningu", async () => {
    const done = (await post("/api/workouts")).body.data as { id: string };
    expect((await patch(`/api/workouts/${done.id}`, { status: "COMPLETED" })).status).toBe(200);
    const active = (await post("/api/workouts")).body.data as { id: string };
    expect(active.id).not.toBe(done.id);

    expect((await patch(`/api/workouts/${done.id}`, { workoutName: "Poprawiona nazwa" })).status).toBe(200);

    const res = await request(app).get("/api/workouts/active").set(auth(user));
    expect(res.body.data.activeWorkoutId).toBe(active.id);
  });

  it("ukończenie treningu czyści wskaźnik i przebudowuje statystyki w jednej transakcji", async () => {
    const exercise = await createTestExercise(null);
    const w = (await post("/api/workouts")).body.data as { id: string };
    const item = (await post(`/api/workouts/${w.id}/exercises`, { exerciseId: exercise.id })).body.data as { id: string };
    expect((await post(`/api/workouts/items/${item.id}/sets`, { weight: 80, repetitions: 5 })).status).toBe(201);

    expect((await patch(`/api/workouts/${w.id}`, { status: "COMPLETED" })).status).toBe(200);

    const stats = await prisma.exerciseUserStats.findFirst({ where: { userId: user.id, exerciseId: exercise.id } });
    expect(Number(stats?.maxWeight)).toBe(80);
    expect((await request(app).get("/api/workouts/active").set(auth(user))).body.data.activeWorkoutId).toBeNull();
  });

  it("wartości spoza zakresu i nieistniejące powiązania dają 4xx, nie 500", async () => {
    const exercise = await createTestExercise(null);
    const w = (await post("/api/workouts")).body.data as { id: string };
    const item = (await post(`/api/workouts/${w.id}/exercises`, { exerciseId: exercise.id })).body.data as { id: string };

    expect((await post(`/api/workouts/items/${item.id}/sets`, { weight: 10000, repetitions: 5 })).status).toBe(400);
    expect((await post(`/api/workouts/${w.id}/exercises`, { exerciseId: uuid() })).status).toBe(400);
    // The failed request rolled back cleanly: the workout still accepts writes.
    expect((await post(`/api/workouts/items/${item.id}/sets`, { weight: 50, repetitions: 5 })).status).toBe(201);
  });

  it("trening zaczęty offline zachowuje czas startu; przyszły lub bardzo stary nie jest zapisywany", async () => {
    const create = async (startedAt: string) => {
      await prisma.user.update({ where: { id: user.id }, data: { activeWorkoutId: null } });
      const res = await post("/api/workouts", { startedAt });
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      return new Date(res.body.data.createdAt).getTime();
    };
    const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
    const halfHourAgo = ago(30 * 60_000);
    expect(await create(halfHourAgo)).toBe(new Date(halfHourAgo).getTime());
    expect(Date.now() - (await create(ago(-3_600_000)))).toBeLessThan(60_000);
    expect(await create(ago(-3_600_000))).toBeLessThanOrEqual(Date.now() + 1000);
    expect(Date.now() - (await create(ago(400 * 86_400_000)))).toBeLessThan(60_000);
  });

  it("powtórzone dodanie ćwiczenia z tym samym clientId zwraca tę samą pozycję", async () => {
    const exercise = await createTestExercise(null);
    const w = (await post("/api/workouts")).body.data as { id: string };
    const body = { exerciseId: exercise.id, clientId: "c-1" };
    const first = await post(`/api/workouts/${w.id}/exercises`, body);
    const second = await post(`/api/workouts/${w.id}/exercises`, body);
    expect(second.status, JSON.stringify(second.body)).toBe(201);
    expect(second.body.data.id).toBe(first.body.data.id);
    expect(await prisma.workoutItem.count({ where: { workoutId: w.id } })).toBe(1);
  });

  it("GET /api/workouts?limit=1 działa (query po transformacji)", async () => {
    await post("/api/workouts");
    const res = await request(app).get("/api/workouts?limit=1").set(auth(user));
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });

  it("cudze prywatne ćwiczenie: GET /:id daje 404", async () => {
    const foreign = await createTestExercise(other.id, "Cudze");
    expect((await request(app).get(`/api/exercises/${foreign.id}`).set(auth(user))).status).toBe(404);
    expect((await request(app).get(`/api/exercises/${foreign.id}`).set(auth(other))).status).toBe(200);
  });
});
