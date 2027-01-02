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

  describe("trening zaczęty offline, gdy inny już trwa", () => {
    const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
    const activeId = async () => (await request(app).get("/api/workouts/active").set(auth(user))).body.data.activeWorkoutId as string;
    const start = async (body: object = {}) => (await post("/api/workouts", body)).body.data.id as string;

    it("jest osobnym treningiem; trwa ten zaczęty później", async () => {
      const running = await start({ workoutName: "na komputerze" });
      const offline = await start({ workoutName: "z siłowni", startedAt: ago(3_600_000), clientId: "offline-1" });
      expect(offline).not.toBe(running);
      expect(await activeId()).toBe(running);
      expect(await start({ startedAt: ago(3_600_000), clientId: "offline-1" })).toBe(offline);
      expect(await prisma.workout.count({ where: { userId: user.id, status: "DRAFT" } })).toBe(2);
    });

    it("zaczęty później niż trwający sam staje się trwającym", async () => {
      const old = await start();
      await prisma.workout.update({ where: { id: old }, data: { createdAt: new Date(Date.now() - 86_400_000) } });
      const offline = await start({ startedAt: ago(1_800_000) });
      expect(offline).not.toBe(old);
      expect(await activeId()).toBe(offline);
    });

    it("zwykłe drugie stuknięcie nadal zwraca trwający trening", async () => {
      const running = await start({ startedAt: ago(500) });
      expect(await start({ startedAt: ago(0) })).toBe(running);
    });
  });

  describe("zmiana, która czekała w kolejce PWA (changeAgeMs)", () => {
    const HOUR = 3_600_000;
    const setup = async () => {
      const exercise = await createTestExercise(null);
      const w = (await post("/api/workouts", { startedAt: new Date(Date.now() - 2 * HOUR).toISOString(), changeAgeMs: 2 * HOUR })).body.data;
      const item = (await post(`/api/workouts/${w.id}/exercises`, { exerciseId: exercise.id, changeAgeMs: 2 * HOUR })).body.data;
      const set = (await post(`/api/workouts/items/${item.id}/sets`, { weight: 50, repetitions: 5, changeAgeMs: 2 * HOUR })).body.data;
      return { w, item, set } as { w: { id: string }; item: { id: string }; set: { id: string } };
    };

    it("starsza nie nadpisuje nowszej: nazwa, notatka i seria", async () => {
      const { w, item, set } = await setup();
      await patch(`/api/workouts/${w.id}`, { workoutName: "nowa" });
      await patch(`/api/workouts/items/${item.id}`, { notes: "nowa" });
      await patch(`/api/workouts/sets/${set.id}`, { weight: 60 });

      const late = await patch(`/api/workouts/${w.id}`, { workoutName: "stara", changeAgeMs: HOUR });
      expect(late.status).toBe(200);
      expect(late.body.data.workoutName).toBe("nowa");
      expect((await patch(`/api/workouts/items/${item.id}`, { notes: "stara", changeAgeMs: HOUR })).body.data.notes).toBe("nowa");
      expect(Number((await patch(`/api/workouts/sets/${set.id}`, { weight: 40, changeAgeMs: HOUR })).body.data.weight)).toBe(60);
      expect(Number((await prisma.workoutSet.findUniqueOrThrow({ where: { id: set.id } })).weight)).toBe(60);
    });

    it("kolejne zmiany z jednej kolejki stosują się wszystkie, także po pominięciu ćwiczenia", async () => {
      const { w, item, set } = await setup();
      const skipped = await createTestExercise(null);
      expect((await post(`/api/workouts/${w.id}/skip-plan-exercise`, { exerciseId: skipped.id, changeAgeMs: HOUR + 3000 })).status).toBe(200);
      await patch(`/api/workouts/${w.id}`, { workoutName: "raz", changeAgeMs: HOUR + 2000 });
      await patch(`/api/workouts/${w.id}`, { workoutName: "dwa", changeAgeMs: HOUR });
      await patch(`/api/workouts/items/${item.id}`, { notes: "z sali", changeAgeMs: HOUR });
      await patch(`/api/workouts/sets/${set.id}`, { weight: 55, changeAgeMs: HOUR });
      const saved = await prisma.workout.findUniqueOrThrow({ where: { id: w.id }, include: { items: { include: { sets: true } } } });
      expect(saved).toMatchObject({ workoutName: "dwa", items: [{ notes: "z sali" }] });
      expect(saved.items[0]!.sets.map((s) => Number(s.weight))).toContain(55);
    });

    it("trening zakończony offline nie zostaje w toku, ale nowsza nazwa zostaje", async () => {
      const { w } = await setup();
      await patch(`/api/workouts/${w.id}`, { workoutName: "nowa" });
      const res = await patch(`/api/workouts/${w.id}`, { status: "COMPLETED", workoutName: "stara", durationSeconds: 1800, changeAgeMs: HOUR });
      expect(res.body.data).toMatchObject({ status: "COMPLETED", workoutName: "nowa", durationSeconds: 1800 });
    });
  });

  it("poprawiona godzina rozpoczęcia zapisuje się jako start; przyszła staje się bieżącą", async () => {
    const w = (await post("/api/workouts")).body.data as { id: string };
    await patch(`/api/workouts/${w.id}`, { status: "COMPLETED", durationSeconds: 3600 });
    const start = new Date(Date.now() - 2 * 3_600_000).toISOString();
    expect((await patch(`/api/workouts/${w.id}`, { startedAt: start, durationSeconds: 5400 })).body.data).toMatchObject({ createdAt: start, durationSeconds: 5400 });
    const future = await patch(`/api/workouts/${w.id}`, { startedAt: new Date(Date.now() + 3_600_000).toISOString() });
    expect(new Date(future.body.data.createdAt).getTime()).toBeLessThanOrEqual(Date.now());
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
