import { eq } from "drizzle-orm";
import { exercises, pendingNotes, planItems, plans, profile, syncState, workoutItems, workoutSets, workouts } from "../db/schema";
import { addItem, addSet, createWorkout, updateWorkout } from "../db/repositories";
import { seedExercise, setupWorld } from "../db/testing";
import { markRejected, nextBatch } from "./outbox";
import { pullAll } from "./pull";
import { emptyPull, fakeApi } from "./testApi";

const W = "11111111-1111-4111-8111-111111111111";
const stamp = "2026-01-01T09:00:00.000Z";
const wRow = (id: string, over: object = {}) => ({
  id, userId: "u1", workoutDate: stamp, status: "COMPLETED" as const, workoutName: "srv", gymName: null, location: null, workoutNotes: null,
  durationSeconds: 60, workoutPlanId: null, skippedPlanExerciseIds: [], createdAt: stamp, updatedAt: stamp, ...over,
});
const prof = { id: "u1", email: "t@t.pl", firstName: "T", lastName: "T", phone: null, isAdmin: false, activeWorkoutId: W };
const cursorOf = (db: ReturnType<typeof setupWorld>["db"]) => db.select().from(syncState).get()?.cursor ?? null;

describe("pullAll snapshot", () => {
  it("pages through snapshotTokens, stores the cursor only after the last page, in the same transaction as the data", async () => {
    const { db } = setupWorld();
    const pages = [
      emptyPull({ cursor: "c-snap", hasMore: true, snapshotToken: "t1", upserts: { ...emptyPull().upserts, workouts: [wRow("a")], profile: prof } }),
      emptyPull({ cursor: "c-snap", hasMore: false, upserts: { ...emptyPull().upserts, workouts: [wRow("b")] } }),
    ];
    let n = 0;
    const api = fakeApi((c) => {
      if (n === 1) expect(cursorOf(db)).toBeNull(); // not stored after page 1
      if (n === 1) expect(c.path).toBe("/api/sync/pull?snapshotToken=t1&ordinaryMachines=1");
      return pages[n++];
    });
    const out = await pullAll({ db, api });
    expect(out).toEqual({ snapshot: true, pages: 2 });
    expect(cursorOf(db)).toBe("c-snap");
    expect(db.select().from(syncState).get()?.initialPullAt).not.toBeNull();
    expect(db.select().from(workouts).all().map((w) => w.id).sort()).toEqual(["a", "b"]);
  });

  it("a failing last page stores no cursor and no data of that page (atomic)", async () => {
    const { db } = setupWorld();
    const bad = emptyPull({ upserts: { ...emptyPull().upserts, workouts: [wRow("a"), { ...wRow("b"), createdAt: null as unknown as string }] } });
    await expect(pullAll({ db, api: fakeApi(() => bad) })).rejects.toThrow();
    expect(cursorOf(db)).toBeNull();
    expect(db.select().from(workouts).all()).toHaveLength(0);
  });

  it("removes local rows the server no longer has, except rows with unsent ops", async () => {
    const { db, ctx } = setupWorld();
    seedExercise(db, "ex-gone", "Gone");
    seedExercise(db, "ex-keep", "Keep");
    db.insert(workouts).values(wRow("old")).run();
    db.insert(workoutItems).values({ id: "i-old", workoutId: "old", exerciseId: "ex-keep", orderInWorkout: 1, notes: null, previousNote: null, createdAt: stamp, updatedAt: stamp }).run();
    db.insert(workoutSets).values({ id: "s-old", itemId: "i-old", setNumber: 1, weight: "50", repetitions: 5, createdAt: stamp, updatedAt: stamp }).run();
    const local = createWorkout(ctx, { workoutName: "local only" });
    const snap = emptyPull({ upserts: { ...emptyPull().upserts, exercises: [{ id: "ex-keep", name: "Keep", muscleGroups: ["CHEST"], description: null, creatorUserId: null, photos: [], createdAt: stamp, updatedAt: stamp }] } });
    await pullAll({ db, api: fakeApi(() => snap) });
    expect(db.select().from(workouts).all().map((w) => w.id)).toEqual([local.id]);
    expect(db.select().from(workoutItems).all()).toHaveLength(0);
    expect(db.select().from(workoutSets).all()).toHaveLength(0);
    expect(db.select().from(exercises).all().map((e) => e.id)).toEqual(["ex-keep"]);
  });
});

describe("pullAll snapshot and rejected operations", () => {
  it("keeps a record whose create was rejected (open issue) together with its items and sets", async () => {
    const { db, ctx } = setupWorld();
    seedExercise(db, "ex", "E");
    const w = createWorkout(ctx);
    const item = addItem(ctx, w.id, "ex");
    addSet(ctx, item.id, { weight: 50, repetitions: 5 });
    for (const op of nextBatch(db)) markRejected(db, op.opId, { code: "not_found", error: "x" }, stamp);
    const snap = emptyPull({ upserts: { ...emptyPull().upserts, exercises: [{ id: "ex", name: "E", muscleGroups: ["CHEST"], description: null, creatorUserId: null, photos: [], createdAt: stamp, updatedAt: stamp }] } });
    await pullAll({ db, api: fakeApi(() => snap) }, { forceSnapshot: true });
    expect(db.select().from(workouts).all().map((r) => r.id)).toEqual([w.id]);
    expect(db.select().from(workoutItems).all()).toHaveLength(1);
    expect(db.select().from(workoutSets).all()).toHaveLength(1);
  });
});

describe("pullAll incremental", () => {
  const seeded = async () => {
    const w = setupWorld();
    await pullAll({ db: w.db, api: fakeApi(() => emptyPull({ cursor: "c0" })) });
    return w;
  };

  it("follows hasMore with the returned cursor and applies each response with its cursor", async () => {
    const { db } = await seeded();
    const seen: string[] = [];
    const api = fakeApi((c) => {
      seen.push(c.path);
      return seen.length === 1
        ? emptyPull({ cursor: "c1", hasMore: true, upserts: { ...emptyPull().upserts, workouts: [wRow("a")] } })
        : emptyPull({ cursor: "c2", upserts: { ...emptyPull().upserts, workouts: [wRow("b")] } });
    });
    await pullAll({ db, api });
    expect(seen).toEqual(["/api/sync/pull?cursor=c0&ordinaryMachines=1", "/api/sync/pull?cursor=c1&ordinaryMachines=1"]);
    expect(cursorOf(db)).toBe("c2");
    expect(db.select().from(workouts).all()).toHaveLength(2);
  });

  it("skips a record with an unsent op (local wins) but applies others", async () => {
    const { db, ctx } = await seeded();
    const w = createWorkout(ctx, { workoutName: "mine" });
    updateWorkout(ctx, w.id, { workoutName: "mine 2" });
    const api = fakeApi(() => emptyPull({ cursor: "c1", upserts: { ...emptyPull().upserts, workouts: [wRow(w.id, { workoutName: "server" }), wRow("other")] } }));
    await pullAll({ db, api });
    expect(db.select().from(workouts).where(eq(workouts.id, w.id)).get()?.workoutName).toBe("mine 2");
    expect(db.select().from(workouts).where(eq(workouts.id, "other")).get()).toBeDefined();
  });

  it("derived data (pending notes, activeWorkoutId) only with an empty outbox", async () => {
    const { db, ctx } = await seeded();
    seedExercise(db, "ex1", "E");
    const data = emptyPull({ cursor: "c1", upserts: { ...emptyPull().upserts, pendingNotes: [{ exerciseId: "ex1", note: "n", updatedAt: stamp }], profile: prof } });
    const w = createWorkout(ctx);
    await pullAll({ db, api: fakeApi(() => data) });
    expect(db.select().from(pendingNotes).all()).toHaveLength(0);
    expect(db.select().from(profile).get()?.activeWorkoutId).toBe(w.id);
    const { db: db2 } = await seeded();
    await pullAll({ db: db2, api: fakeApi(() => data) });
    expect(db2.select().from(pendingNotes).get()?.note).toBe("n");
    expect(db2.select().from(profile).get()?.activeWorkoutId).toBe(W);
  });

  it("applies deletes with local cascades (workout, exercise, plan, pending note)", async () => {
    const { db } = await seeded();
    seedExercise(db, "ex1", "E");
    db.insert(workouts).values(wRow("w1")).run();
    db.insert(workoutItems).values({ id: "i1", workoutId: "w1", exerciseId: "ex1", orderInWorkout: 1, notes: null, previousNote: null, createdAt: stamp, updatedAt: stamp }).run();
    db.insert(workoutSets).values({ id: "s1", itemId: "i1", setNumber: 1, weight: "1", repetitions: 1, createdAt: stamp, updatedAt: stamp }).run();
    db.insert(plans).values({ id: "p1", name: "Plan", shortName: null, creatorUserId: "u1", isPublic: false, isFavorite: false, createdAt: stamp, updatedAt: stamp }).run();
    db.insert(planItems).values({ id: "pi1", planId: "p1", exerciseId: "ex1", orderInPlan: 1 }).run();
    db.insert(workouts).values(wRow("w2", { workoutPlanId: "p1" })).run();
    db.insert(pendingNotes).values({ id: "ex1", exerciseId: "ex1", note: "x", updatedAt: stamp }).run();
    const del = (entity: string, id: string) => ({ entity, id }) as never;
    await pullAll({ db, api: fakeApi(() => emptyPull({ cursor: "c1", deletes: [del("workout", "w1"), del("plan", "p1"), del("pendingNote", "ex1")] })) });
    expect(db.select().from(workoutItems).all()).toHaveLength(0);
    expect(db.select().from(workoutSets).all()).toHaveLength(0);
    expect(db.select().from(planItems).all()).toHaveLength(0);
    expect(db.select().from(pendingNotes).all()).toHaveLength(0);
    expect(db.select().from(workouts).where(eq(workouts.id, "w2")).get()?.workoutPlanId).toBeNull();
    await pullAll({ db, api: fakeApi(() => emptyPull({ cursor: "c2", deletes: [del("exercise", "ex1")] })) });
    expect(db.select().from(exercises).all()).toHaveLength(0);
  });

  it("a delete wins over unsent ops: the row goes away, the op stays to be rejected", async () => {
    const { db, ctx } = await seeded();
    seedExercise(db, "ex1", "E");
    const w = createWorkout(ctx);
    addItem(ctx, w.id, "ex1");
    await pullAll({ db, api: fakeApi(() => emptyPull({ cursor: "c1", deletes: [{ entity: "workout", id: w.id }] })) });
    expect(db.select().from(workouts).all()).toHaveLength(0);
    expect(db.select().from(workoutItems).all()).toHaveLength(0);
  });

  it("resyncRequired starts a snapshot and keeps the outbox", async () => {
    const { db, ctx } = await seeded();
    const w = createWorkout(ctx);
    const paths: string[] = [];
    const api = fakeApi((c) => {
      paths.push(c.path);
      return c.path.includes("cursor=") ? emptyPull({ cursor: null, resyncRequired: true }) : emptyPull({ cursor: "fresh" });
    });
    const out = await pullAll({ db, api });
    expect(out.snapshot).toBe(true);
    expect(paths).toEqual(["/api/sync/pull?cursor=c0&ordinaryMachines=1", "/api/sync/pull?ordinaryMachines=1"]);
    expect(cursorOf(db)).toBe("fresh");
    expect(db.select().from(workouts).where(eq(workouts.id, w.id)).get()).toBeDefined(); // pending create survived the prune
  });
});

describe("a newer server (#249)", () => {
  it("ignores rows, fields and deletes this build does not know", async () => {
    const { db } = setupWorld();
    const page = emptyPull({
      upserts: { ...emptyPull().upserts, workouts: [wRow("a", { futureField: "x" })], profile: { ...prof, futureField: "x" }, futureRows: [{ id: "f1" }] } as never,
      deletes: [{ entity: "futureEntity", id: "f2" }] as never,
    });
    await pullAll({ db, api: fakeApi(() => page) });
    expect(db.select().from(workouts).all().map((w) => w.id)).toEqual(["a"]);
    expect(db.select().from(profile).get()?.email).toBe("t@t.pl");
    await pullAll({ db, api: fakeApi(() => emptyPull({ upserts: { ...emptyPull().upserts, workouts: [wRow("a", { workoutName: "new", futureField: "y" })] } as never })) });
    expect(db.select().from(workouts).get()?.workoutName).toBe("new");
  });
});

describe("plan alternatives (#295)", () => {
  it("stores alternativeExerciseIds of plan items; an older server without the field leaves []", async () => {
    const { db } = setupWorld();
    const plan = (items: object[]) => ({ id: "p1", name: "Plan", shortName: null, creatorUserId: "u1", isPublic: false, isFavorite: false, createdAt: stamp, updatedAt: stamp, items });
    await pullAll({ db, api: fakeApi(() => emptyPull({ upserts: { ...emptyPull().upserts, plans: [plan([{ id: "pi1", exerciseId: "e1", orderInPlan: 0, alternativeExerciseIds: ["e2", "e3"] }])] } as never })) });
    expect(db.select().from(planItems).all().map((i) => i.alternativeExerciseIds)).toEqual([["e2", "e3"]]);
    await pullAll({ db, api: fakeApi(() => emptyPull({ upserts: { ...emptyPull().upserts, plans: [plan([{ id: "pi1", exerciseId: "e1", orderInPlan: 0 }])] } as never })) });
    expect(db.select().from(planItems).all().map((i) => i.alternativeExerciseIds)).toEqual([[]]);
  });
});

describe("supersets (#341)", () => {
  it("stores supersetGroup of workout items and plan items; an older server without the field leaves null (plan) or the local value (item)", async () => {
    const { db } = setupWorld();
    const item = (over: object = {}) => ({ id: "i1", workoutId: W, exerciseId: "ex1", orderInWorkout: 1, notes: null, previousNote: null, createdAt: stamp, updatedAt: stamp, ...over });
    const plan = (items: object[]) => ({ id: "p1", name: "Plan", shortName: null, creatorUserId: "u1", isPublic: false, isFavorite: false, createdAt: stamp, updatedAt: stamp, items });
    const pull = (workoutItemRows: object[], planItemRows: object[]) =>
      emptyPull({ upserts: { ...emptyPull().upserts, workouts: [wRow(W)], workoutItems: workoutItemRows, plans: [plan(planItemRows)] } as never });
    await pullAll({ db, api: fakeApi(() => pull([item({ supersetGroup: "g1" })], [{ id: "pi1", exerciseId: "ex1", orderInPlan: 0, supersetGroup: "g1" }])) });
    expect(db.select().from(workoutItems).all().map((i) => i.supersetGroup)).toEqual(["g1"]);
    expect(db.select().from(planItems).all().map((i) => i.supersetGroup)).toEqual(["g1"]);
    await pullAll({ db, api: fakeApi(() => pull([item()], [{ id: "pi1", exerciseId: "ex1", orderInPlan: 0 }])) });
    expect(db.select().from(workoutItems).all().map((i) => i.supersetGroup)).toEqual(["g1"]);
    expect(db.select().from(planItems).all().map((i) => i.supersetGroup)).toEqual([null]);
    await pullAll({ db, api: fakeApi(() => pull([item({ supersetGroup: null })], [])) });
    expect(db.select().from(workoutItems).all().map((i) => i.supersetGroup)).toEqual([null]);
  });
});

describe("plan versions (ADR 046)", () => {
  it("stores currentVersion of plans and workoutPlanVersion of workouts; an older server without them leaves the local values", async () => {
    const { db } = setupWorld();
    const plan = (over: object = {}) => ({ id: "p1", name: "Plan", shortName: null, creatorUserId: "u1", isPublic: false, isFavorite: false, createdAt: stamp, updatedAt: stamp, items: [], ...over });
    const pull = (workoutRow: object, planRow: object) =>
      emptyPull({ upserts: { ...emptyPull().upserts, workouts: [workoutRow], plans: [planRow] } as never });
    await pullAll({ db, api: fakeApi(() => pull(wRow(W, { workoutPlanId: "p1", workoutPlanVersion: 3 }), plan({ currentVersion: 3 }))) });
    expect(db.select().from(plans).all().map((p) => p.currentVersion)).toEqual([3]);
    expect(db.select().from(workouts).all().map((w) => w.workoutPlanVersion)).toEqual([3]);
    await pullAll({ db, api: fakeApi(() => pull(wRow(W, { workoutPlanId: "p1" }), plan())) });
    expect(db.select().from(plans).all().map((p) => p.currentVersion)).toEqual([3]);
    expect(db.select().from(workouts).all().map((w) => w.workoutPlanVersion)).toEqual([3]);
    await pullAll({ db, api: fakeApi(() => pull(wRow(W, { workoutPlanId: "p1", workoutPlanVersion: null }), plan({ currentVersion: 1 }))) });
    expect(db.select().from(workouts).all().map((w) => w.workoutPlanVersion)).toEqual([null]);
    expect(db.select().from(plans).all().map((p) => p.currentVersion)).toEqual([1]);
  });
});

describe("plan audience (#402, ADR 058)", () => {
  it("stores the audience of a built-in plan; an older server without it leaves the local value", async () => {
    const { db } = setupWorld();
    const plan = (over: object = {}) => ({ id: "b1", name: "FBW", shortName: null, creatorUserId: null, isPublic: true, isFavorite: false, createdAt: stamp, updatedAt: stamp, items: [], ...over });
    const pull = (planRow: object) => emptyPull({ upserts: { ...emptyPull().upserts, plans: [planRow] } as never });
    await pullAll({ db, api: fakeApi(() => pull(plan({ audience: "FEMALE" }))) });
    expect(db.select().from(plans).all().map((p) => p.audience)).toEqual(["FEMALE"]);
    await pullAll({ db, api: fakeApi(() => pull(plan())) });
    expect(db.select().from(plans).all().map((p) => p.audience)).toEqual(["FEMALE"]);
  });
});

describe("plan days (ADR 065)", () => {
  it("stores the day fields of a plan with days; an older server without them leaves the local values", async () => {
    const { db } = setupWorld();
    const plan = (over: object = {}) => ({ id: "b1", name: "FBW - Trening A", shortName: null, creatorUserId: null, isPublic: true, isFavorite: false, createdAt: stamp, updatedAt: stamp, items: [], ...over });
    const pull = (planRow: object) => emptyPull({ upserts: { ...emptyPull().upserts, plans: [planRow] } as never });
    const days = { programId: "g1", programName: "FBW", dayName: "Trening A", dayOrder: 0 };
    await pullAll({ db, api: fakeApi(() => pull(plan(days))) });
    const stored = () => db.select().from(plans).all().map((p) => ({ programId: p.programId, programName: p.programName, dayName: p.dayName, dayOrder: p.dayOrder }));
    expect(stored()).toEqual([days]);
    await pullAll({ db, api: fakeApi(() => pull(plan())) });
    expect(stored()).toEqual([days]);
  });
});

describe("outside the weekly goal (ADR 125)", () => {
  it("stores outsideGoal of plans and workouts; an older server without it leaves the local values", async () => {
    const { db } = setupWorld();
    const plan = (over: object = {}) => ({ id: "p1", name: "Brzuch", shortName: null, creatorUserId: "u1", isPublic: false, isFavorite: false, createdAt: stamp, updatedAt: stamp, items: [], ...over });
    const pull = (workout: object, planRow: object) => emptyPull({ upserts: { ...emptyPull().upserts, workouts: [workout], plans: [planRow] } as never });
    const stored = () => [...db.select().from(plans).all(), ...db.select().from(workouts).all()].map((r) => r.outsideGoal);
    await pullAll({ db, api: fakeApi(() => pull(wRow(W), plan())) });
    expect(stored()).toEqual([false, false]);
    await pullAll({ db, api: fakeApi(() => pull(wRow(W, { outsideGoal: true }), plan({ outsideGoal: true }))) });
    expect(stored()).toEqual([true, true]);
    await pullAll({ db, api: fakeApi(() => pull(wRow(W), plan())) });
    expect(stored()).toEqual([true, true]);
  });
});

describe("extra day (ADR 070)", () => {
  it("stores dayOptional; an older server without it leaves the local value", async () => {
    const { db } = setupWorld();
    const plan = (over: object = {}) => ({ id: "b1", name: "FBW - Trening C", shortName: null, creatorUserId: null, isPublic: true, isFavorite: false, createdAt: stamp, updatedAt: stamp, items: [], programId: "g1", programName: "FBW", dayName: "Trening C", dayOrder: 2, ...over });
    const pull = (planRow: object) => emptyPull({ upserts: { ...emptyPull().upserts, plans: [planRow] } as never });
    const stored = () => db.select().from(plans).all().map((p) => p.dayOptional);
    await pullAll({ db, api: fakeApi(() => pull(plan())) });
    expect(stored()).toEqual([false]);
    await pullAll({ db, api: fakeApi(() => pull(plan({ dayOptional: true }))) });
    expect(stored()).toEqual([true]);
    await pullAll({ db, api: fakeApi(() => pull(plan())) });
    expect(stored()).toEqual([true]);
  });
});
