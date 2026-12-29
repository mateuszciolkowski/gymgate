import { count, eq } from "drizzle-orm";
import { operationSchema } from "../../sync/wireFixture";
import { ValidationError } from "../../domain/validation";
import { exercises, outbox, pendingNotes, planItems, plans, workoutItems, workoutSets, workouts } from "../schema";
import { outboxOps, seedExercise, setupWorld, testCtx } from "../testing";
import type { Ctx } from "../types";
import {
  addExerciseWithPair,
  addExercisesWithPairs,
  addItem,
  addItemPairedWith,
  addSet,
  completeWorkout,
  reopenWorkout,
  createExercise,
  createPlan,
  createWorkout,
  deleteExercise,
  deleteItem,
  deletePlan,
  deleteSet,
  deleteWorkout,
  duplicatePlan,
  duplicateProgram,
  exerciseDeleteImpact,
  getActiveWorkout,
  getActiveWorkoutId,
  getPendingNote,
  getPlan,
  getProfile,
  getWorkout,
  linkItems,
  listPlans,
  listWorkouts,
  setPlanFavorite,
  skipPlanExercise,
  swapItem,
  updateExercise,
  updateItemNotes,
  updatePlan,
  updateSet,
  unlinkItemSuperset,
  updateWorkout,
} from "./index";

const EX_A = "aaaaaaaa-0000-4000-8000-000000000001";
const EX_B = "aaaaaaaa-0000-4000-8000-000000000002";
const EX_PRIVATE = "aaaaaaaa-0000-4000-8000-000000000003";

function world(opts: { isAdmin?: boolean } = {}) {
  const w = setupWorld(opts);
  seedExercise(w.db, EX_A, "Bench", null);
  seedExercise(w.db, EX_B, "Squat", "1");
  seedExercise(w.db, EX_PRIVATE, "Mine", w.ctx.userId);
  return w;
}

const countOf = (db: Ctx["db"], t: typeof outbox | typeof workouts | typeof workoutItems | typeof workoutSets | typeof plans | typeof planItems | typeof pendingNotes) =>
  db.select({ n: count() }).from(t).get()!.n;

/** Every queued payload must satisfy the backend's push schema (wireFixture = copy of sync.schema.ts). */
function expectWireValid(db: Ctx["db"]) {
  for (const op of outboxOps(db)) {
    const r = operationSchema.safeParse(op);
    expect({ type: op.type, ok: r.success, issues: r.success ? [] : r.error.issues }).toEqual({ type: op.type, ok: true, issues: [] });
  }
}

describe("workout actions", () => {
  it("createWorkout: row + pointer + workout.create op in one go; older draft stays a draft", () => {
    const { db, ctx } = world();
    const first = createWorkout(ctx, { workoutName: "Push", gymName: "" });
    const second = createWorkout(ctx, {});
    expect(getActiveWorkoutId(db)).toBe(second.id);
    expect(getWorkout(db, first.id)?.status).toBe("DRAFT");
    expect(getWorkout(db, first.id)?.gymName).toBeNull();
    const ops = outboxOps(db);
    expect(ops).toHaveLength(2);
    expect(ops[0]).toMatchObject({ type: "workout.create", id: first.id, workoutName: "Push", startedAt: first.createdAt });
    expect(ops[0]).not.toHaveProperty("gymName");
    expectWireValid(db);
  });

  it("createWorkout with a plan stores the reference and sends workoutPlanId", () => {
    const { db, ctx } = world();
    const plan = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_A], isPublic: false });
    const w = createWorkout(ctx, { workoutPlanId: plan.id });
    expect(getWorkout(db, w.id)?.workoutPlanId).toBe(plan.id);
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "workout.create", workoutPlanId: plan.id });
    expectWireValid(db);
  });

  it("updateWorkout sends only changed fields and clears empty text to null", () => {
    const { db, ctx } = world();
    const w = createWorkout(ctx, { workoutName: "Old" });
    updateWorkout(ctx, w.id, { workoutName: "", durationSeconds: 90, workoutNotes: "n" });
    expect(getWorkout(db, w.id)).toMatchObject({ workoutName: null, durationSeconds: 90, workoutNotes: "n" });
    expect(outboxOps(db).at(-1)).toEqual(expect.objectContaining({ type: "workout.update", id: w.id, workoutName: null, durationSeconds: 90, workoutNotes: "n" }));
    expect(outboxOps(db).at(-1)).not.toHaveProperty("gymName");
    expectWireValid(db);
  });

  it("completeWorkout enforces the completion rule, completes, clears the pointer and queues workout.complete", () => {
    const { db, ctx } = world();
    const w = createWorkout(ctx, {});
    expect(() => completeWorkout(ctx, w.id, 100)).toThrow("Dodaj ćwiczenie, żeby zakończyć trening.");
    const item = addItem(ctx, w.id, EX_A);
    expect(() => completeWorkout(ctx, w.id, 100)).toThrow('Ćwiczenie "Bench" nie ma żadnych serii. Dodaj serię lub usuń to ćwiczenie.');
    addSet(ctx, item.id, { weight: 60, repetitions: 5 });
    completeWorkout(ctx, w.id, 3600);
    expect(getWorkout(db, w.id)).toMatchObject({ status: "COMPLETED", durationSeconds: 3600 });
    expect(getActiveWorkoutId(db)).toBeNull();
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "workout.complete", id: w.id, durationSeconds: 3600 });
    expectWireValid(db);
  });

  it("reopenWorkout: the finished workout is in progress and active again; a running one queues nothing (ADR 089)", () => {
    const { db, ctx } = world();
    const w = createWorkout(ctx, {});
    completeWorkout(ctx, w.id, 10, { force: true });
    reopenWorkout(ctx, w.id);
    expect(getWorkout(db, w.id)).toMatchObject({ status: "DRAFT" });
    expect(getActiveWorkoutId(db)).toBe(w.id);
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "workout.reopen", id: w.id });
    expectWireValid(db);
    const n = countOf(db, outbox);
    reopenWorkout(ctx, w.id);
    expect(countOf(db, outbox)).toBe(n);
  });

  it("completeWorkout force skips the rule (abandoned workout, D-24); completing twice queues nothing new", () => {
    const { db, ctx } = world();
    const w = createWorkout(ctx, {});
    completeWorkout(ctx, w.id, 10, { force: true });
    const n = countOf(db, outbox);
    completeWorkout(ctx, w.id, 10);
    expect(countOf(db, outbox)).toBe(n);
  });

  it("completing an older draft does not drop the newer active workout", () => {
    const { db, ctx } = world();
    const older = createWorkout(ctx, {});
    const newer = createWorkout(ctx, {});
    completeWorkout(ctx, older.id, 5, { force: true });
    expect(getActiveWorkoutId(db)).toBe(newer.id);
  });

  it("deleteWorkout cascades items and sets, clears the pointer", () => {
    const { db, ctx } = world();
    const w = createWorkout(ctx, {});
    const item = addItem(ctx, w.id, EX_A);
    addSet(ctx, item.id, { weight: 10, repetitions: 1 });
    deleteWorkout(ctx, w.id);
    expect([countOf(db, workouts), countOf(db, workoutItems), countOf(db, workoutSets)]).toEqual([0, 0, 0]);
    expect(getProfile(db)?.activeWorkoutId).toBeNull();
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "workout.delete", id: w.id });
    expectWireValid(db);
  });

  it("getActiveWorkout self-heals a pointer to a completed or missing workout", () => {
    const { db, ctx } = world();
    const w = createWorkout(ctx, {});
    db.update(workouts).set({ status: "COMPLETED" }).where(eq(workouts.id, w.id)).run();
    expect(getActiveWorkout(db)).toBeNull();
    expect(getProfile(db)?.activeWorkoutId).toBeNull();
  });

  it("listWorkouts: newest date first, same-day ties by creation, items and sets hydrated", () => {
    const { db, ctx } = world();
    const a = createWorkout(ctx, { workoutDate: "2026-02-01T00:00:00.000Z" });
    const b = createWorkout(ctx, { workoutDate: "2026-02-01T00:00:00.000Z" });
    const c = createWorkout(ctx, { workoutDate: "2026-03-01T00:00:00.000Z" });
    const item = addItem(ctx, a.id, EX_A);
    addSet(ctx, item.id, { weight: 20, repetitions: 3 });
    const list = listWorkouts(db);
    expect(list.map((x) => x.id)).toEqual([c.id, b.id, a.id]);
    expect(list[2]!.items[0]).toMatchObject({ exercise: { name: "Bench" }, sets: [{ weight: "20", repetitions: 3 }] });
    expect(listWorkouts(db, { status: "COMPLETED" })).toEqual([]);
    expect(listWorkouts(db, { limit: 1 })).toHaveLength(1);
  });
});

describe("items, sets and pending notes", () => {
  it("addItem creates an item with NO sets, order = max + 1, item.add op", () => {
    const { db, ctx } = world();
    const w = createWorkout(ctx, {});
    const i1 = addItem(ctx, w.id, EX_A);
    const i2 = addItem(ctx, w.id, EX_B);
    expect([i1.orderInWorkout, i2.orderInWorkout]).toEqual([1, 2]);
    expect(countOf(db, workoutSets)).toBe(0);
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "item.add", id: i2.id, workoutId: w.id, exerciseId: EX_B, orderInWorkout: 2 });
    expectWireValid(db);
  });

  it("notes change upserts the pending note (trimmed), empty note clears it", () => {
    const { db, ctx } = world();
    const w = createWorkout(ctx, {});
    const item = addItem(ctx, w.id, EX_A);
    updateItemNotes(ctx, item.id, "  heavy  ");
    expect(getPendingNote(db, EX_A)).toBe("heavy");
    updateItemNotes(ctx, item.id, "   ");
    expect(getPendingNote(db, EX_A)).toBeNull();
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "item.update", id: item.id, notes: "   " });
    expectWireValid(db);
  });

  it("carry-over: completing stores the note, adding the exercise consumes it into previousNote", () => {
    const { db, ctx } = world();
    const w1 = createWorkout(ctx, {});
    const item = addItem(ctx, w1.id, EX_A);
    addSet(ctx, item.id, { weight: 50, repetitions: 5 });
    db.update(workoutItems).set({ notes: "go slower" }).where(eq(workoutItems.id, item.id)).run(); // set without the notes action
    expect(getPendingNote(db, EX_A)).toBeNull();
    completeWorkout(ctx, w1.id, 60);
    expect(getPendingNote(db, EX_A)).toBe("go slower");

    const w2 = createWorkout(ctx, {});
    const item2 = addItem(ctx, w2.id, EX_A);
    expect(item2.previousNote).toBe("go slower");
    expect(getPendingNote(db, EX_A)).toBeNull();
    expect(countOf(db, pendingNotes)).toBe(0);
    const item3 = addItem(ctx, w2.id, EX_B);
    expect(item3.previousNote).toBeNull();
  });

  it("a carry-over note taken by an exercise that is removed waits again; a newer note is kept (ADR 076)", () => {
    const { ctx, db } = setupWorld();
    seedExercise(db, "e1", "Przysiad");
    const at = "2026-01-01T00:00:00.000Z";
    const add = (note: string) => db.insert(pendingNotes).values({ id: ctx.newId(), exerciseId: "e1", note, updatedAt: at }).run();
    add("łokcie wąsko");
    const w = createWorkout(ctx, {});
    const item = addItem(ctx, w.id, "e1");
    expect(getPendingNote(db, "e1")).toBeNull();
    deleteItem(ctx, item.id);
    expect(getPendingNote(db, "e1")).toBe("łokcie wąsko");
    addItem(ctx, w.id, "e1");
    add("nowsza");
    deleteWorkout(ctx, w.id);
    expect(getPendingNote(db, "e1")).toBe("nowsza");
  });

  it("deleteItem removes its sets", () => {
    const { db, ctx } = world();
    const w = createWorkout(ctx, {});
    const item = addItem(ctx, w.id, EX_A);
    addSet(ctx, item.id, { weight: 1, repetitions: 1 });
    deleteItem(ctx, item.id);
    expect([countOf(db, workoutItems), countOf(db, workoutSets)]).toEqual([0, 0]);
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "item.delete", id: item.id });
    expectWireValid(db);
  });

  it("swapItem replaces an item without sets in one transaction: item.delete then item.add in its place (#295)", () => {
    const { db, ctx } = world();
    const w = createWorkout(ctx, {});
    const first = addItem(ctx, w.id, EX_A);
    addItem(ctx, w.id, EX_PRIVATE);
    const before = outboxOps(db).length;
    const swapped = swapItem(ctx, first.id, EX_B);
    expect(getWorkout(db, w.id)?.items.map((i) => [i.exerciseId, i.orderInWorkout])).toEqual([[EX_B, 1], [EX_PRIVATE, 2]]);
    const ops = outboxOps(db).slice(before);
    expect(ops).toMatchObject([
      { type: "item.delete", id: first.id },
      { type: "item.add", id: swapped.id, workoutId: w.id, exerciseId: EX_B, orderInWorkout: 1 },
    ]);
    expect(ops[0]?.at).toBe(ops[1]?.at);
    addSet(ctx, swapped.id, { weight: 1, repetitions: 1 });
    expect(() => swapItem(ctx, swapped.id, EX_A)).toThrow("Nie można zamienić ćwiczenia z zapisanymi seriami");
    expect(() => swapItem(ctx, "nope", EX_A)).toThrow();
    expect(getWorkout(db, w.id)?.items).toHaveLength(2);
    expectWireValid(db);
  });

  it("addSet numbers sets max + 1, normalizes the weight, validates", () => {
    const { db, ctx } = world();
    const w = createWorkout(ctx, {});
    const item = addItem(ctx, w.id, EX_A);
    const s1 = addSet(ctx, item.id, { weight: "62.50", repetitions: 5 });
    const s2 = addSet(ctx, item.id, { weight: 0, repetitions: 1 });
    expect([s1.setNumber, s1.weight, s2.setNumber, s2.weight]).toEqual([1, "62.5", 2, "0"]);
    expect(() => addSet(ctx, item.id, { weight: -1, repetitions: 5 })).toThrow(ValidationError);
    expect(() => addSet(ctx, item.id, { weight: 10, repetitions: 0 })).toThrow("Wpisz ciężar od 0 do 9999,99 kg i co najmniej 1 powtórzenie");
    expect(() => addSet(ctx, item.id, { weight: 10000, repetitions: 5 })).toThrow(ValidationError);
    expect(countOf(db, workoutSets)).toBe(2);
    expect(outboxOps(db).filter((o) => o.type === "set.add")[0]).toMatchObject({ id: s1.id, itemId: item.id, setNumber: 1, weight: "62.5", repetitions: 5 });
    expectWireValid(db);
  });

  it("updateSet / deleteSet", () => {
    const { db, ctx } = world();
    const w = createWorkout(ctx, {});
    const item = addItem(ctx, w.id, EX_A);
    const s = addSet(ctx, item.id, { weight: 10, repetitions: 5 });
    updateSet(ctx, s.id, { repetitions: 8 });
    expect(getWorkout(db, w.id)?.items[0]?.sets[0]).toMatchObject({ weight: "10", repetitions: 8 });
    expect(outboxOps(db).at(-1)).toEqual(expect.objectContaining({ type: "set.update", id: s.id, repetitions: 8 }));
    expect(outboxOps(db).at(-1)).not.toHaveProperty("weight");
    deleteSet(ctx, s.id);
    expect(countOf(db, workoutSets)).toBe(0);
    expectWireValid(db);
  });

  it("skipPlanExercise: validates, appends once, queues one op", () => {
    const { db, ctx } = world();
    const plan = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_A, EX_B], isPublic: false });
    const w = createWorkout(ctx, { workoutPlanId: plan.id });
    const plain = createWorkout(ctx, {});
    expect(() => skipPlanExercise(ctx, plain.id, EX_A)).toThrow("Trening nie jest powiązany z planem");
    expect(() => skipPlanExercise(ctx, w.id, EX_PRIVATE)).toThrow("Ćwiczenie nie należy do planu tego treningu");
    skipPlanExercise(ctx, w.id, EX_A);
    const before = countOf(db, outbox);
    skipPlanExercise(ctx, w.id, EX_A);
    expect(countOf(db, outbox)).toBe(before);
    expect(getWorkout(db, w.id)?.skippedPlanExerciseIds).toEqual([EX_A]);
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "workout.skipPlanExercise", id: w.id, exerciseId: EX_A });
    expectWireValid(db);
  });
});

describe("exercises", () => {
  it("a workout item carries the primary muscle groups of its exercise (#147)", () => {
    const { ctx } = world();
    const ex = createExercise(ctx, { name: "Martwy", muscleGroups: ["BACK", "GLUTES", "HAMSTRINGS"], primaryMuscleGroups: ["BACK", "GLUTES"] });
    const w = createWorkout(ctx, {});
    addItem(ctx, w.id, ex.id);
    expect(getWorkout(ctx.db, w.id)!.items[0]!.exercise.primaryMuscleGroups).toEqual(["BACK", "GLUTES"]);
  });

  it("primary muscle groups (ADR 017): first by default, several kept, a new list keeps the ones still listed; sent in the ops", () => {
    const { db, ctx } = world();
    const a = createExercise(ctx, { name: "Bench", muscleGroups: ["CHEST", "TRICEPS"] });
    expect(a.primaryMuscleGroups).toEqual(["CHEST"]);
    const b = createExercise(ctx, { name: "Martwy", muscleGroups: ["BACK", "GLUTES", "HAMSTRINGS"], primaryMuscleGroups: ["BACK", "GLUTES"] });
    expect(b.primaryMuscleGroups).toEqual(["BACK", "GLUTES"]);
    expect(updateExercise(ctx, b.id, { muscleGroups: ["GLUTES", "HAMSTRINGS"] }).primaryMuscleGroups).toEqual(["GLUTES"]);
    expect(updateExercise(ctx, b.id, { name: "Martwy 2" }).primaryMuscleGroups).toEqual(["GLUTES"]);
    const ops = outboxOps(db);
    expect(ops[1]).toMatchObject({ type: "exercise.create", primaryMuscleGroups: ["BACK", "GLUTES"] });
    expect(ops[2]).toMatchObject({ type: "exercise.update", muscleGroups: ["GLUTES", "HAMSTRINGS"], primaryMuscleGroups: ["GLUTES"] });
    expect(ops[3]).not.toHaveProperty("primaryMuscleGroups");
    expectWireValid(db);
  });

  it("detailed muscles (ADR 029): a legacy update clears the stale local ones and never sends them", () => {
    const { db, ctx } = world();
    const ex = createExercise(ctx, { name: "Wznosy", muscleGroups: ["SHOULDERS"] });
    db.update(exercises).set({ muscles: ["SIDE_DELTS"], primaryMuscles: ["SIDE_DELTS"] }).where(eq(exercises.id, ex.id)).run();
    expect(updateExercise(ctx, ex.id, { name: "Wznosy bokiem" }).muscles).toEqual(["SIDE_DELTS"]);
    expect(updateExercise(ctx, ex.id, { muscleGroups: ["SHOULDERS", "TRAPS"] }).muscles).toEqual([]);
    const ops = outboxOps(db);
    expect(ops.at(-1)).not.toHaveProperty("muscles");
    expect(ops.at(-1)).not.toHaveProperty("primaryMuscles");
    expectWireValid(db);
  });

  it("detailed muscles (ADR 029): stored with the derived legacy groups and sent with the equipment", () => {
    const { db, ctx } = world();
    const ex = createExercise(ctx, { name: "Wyciskanie skos", muscles: ["UPPER_CHEST", "FRONT_DELTS", "TRICEPS_LATERAL"], primaryMuscles: ["UPPER_CHEST"], equipment: "FREE_WEIGHT" });
    expect(ex).toMatchObject({
      muscles: ["UPPER_CHEST", "FRONT_DELTS", "TRICEPS_LATERAL"],
      primaryMuscles: ["UPPER_CHEST"],
      muscleGroups: ["CHEST", "SHOULDERS", "TRICEPS"],
      primaryMuscleGroups: ["CHEST"],
      equipment: "FREE_WEIGHT",
    });
    const updated = updateExercise(ctx, ex.id, { muscles: ["SIDE_DELTS", "TRAPS"], equipment: null });
    // The old primary muscle is gone, so the first one becomes primary.
    expect(updated).toMatchObject({ muscles: ["SIDE_DELTS", "TRAPS"], primaryMuscles: ["SIDE_DELTS"], muscleGroups: ["SHOULDERS", "TRAPS"], primaryMuscleGroups: ["SHOULDERS"], equipment: null });
    const [create, update] = outboxOps(db);
    expect(create).toMatchObject({ muscles: ["UPPER_CHEST", "FRONT_DELTS", "TRICEPS_LATERAL"], primaryMuscles: ["UPPER_CHEST"], muscleGroups: ["CHEST", "SHOULDERS", "TRICEPS"], equipment: "FREE_WEIGHT" });
    expect(update).toMatchObject({ muscles: ["SIDE_DELTS", "TRAPS"], primaryMuscles: ["SIDE_DELTS"], muscleGroups: ["SHOULDERS", "TRAPS"], primaryMuscleGroups: ["SHOULDERS"], equipment: null });
    expect(() => createExercise(ctx, { name: "X", muscles: [] })).toThrow("Wybierz przynajmniej jedną grupę mięśniową");
    expect(() => createExercise(ctx, { name: "X", muscles: ["SHOULDERS"] })).toThrow("Nieprawidłowa grupa mięśniowa");
    // Generic arm and calf parts are legacy only too (ADR 034).
    expect(() => createExercise(ctx, { name: "X", muscles: ["TRICEPS"] })).toThrow("Nieprawidłowa grupa mięśniowa");
    expect(() => updateExercise(ctx, ex.id, { muscles: [] })).toThrow("Wybierz przynajmniej jedną grupę mięśniową");
    expectWireValid(db);
  });

  it("create / update / delete with ops, permissions and validation", () => {
    const { db, ctx } = world();
    expect(() => createExercise(ctx, { name: " ", muscleGroups: ["CHEST"] })).toThrow("Wpisz nazwę ćwiczenia");
    expect(() => createExercise(ctx, { name: "X", muscleGroups: [] })).toThrow("Wybierz przynajmniej jedną grupę mięśniową");
    expect(() => createExercise(ctx, { name: "X", muscleGroups: ["CHEST"], isGlobal: true })).toThrow("Brak uprawnień do tworzenia globalnych ćwiczeń");
    const e = createExercise(ctx, { name: " Row ", muscleGroups: ["BACK"], description: "d" });
    expect(e).toMatchObject({ name: "Row", creatorUserId: ctx.userId });
    updateExercise(ctx, e.id, { description: null, name: "Row 2" });
    expect(() => updateExercise(ctx, EX_A, { name: "Hack" })).toThrow("Możesz edytować tylko własne ćwiczenia");
    deleteExercise(ctx, e.id);
    expect(outboxOps(db).map((o) => o.type)).toEqual(["exercise.create", "exercise.update", "exercise.delete"]);
    expect(outboxOps(db)[1]).toMatchObject({ name: "Row 2", description: null });
    expectWireValid(db);
  });

  it("admin creates global exercises (creator null, isGlobal on the wire)", () => {
    const { db, ctx } = world({ isAdmin: true });
    const e = createExercise(ctx, { name: "Global", muscleGroups: ["ABS"], isGlobal: true });
    expect(e.creatorUserId).toBeNull();
    expect(outboxOps(db)[0]).toMatchObject({ isGlobal: true });
    expectWireValid(db);
  });

  it("delete cascades: workout items with sets, plan items, pending note; impact is reported first", () => {
    const { db, ctx } = world({ isAdmin: true });
    const w = createWorkout(ctx, {});
    const item = addItem(ctx, w.id, EX_B);
    addSet(ctx, item.id, { weight: 5, repetitions: 5 });
    updateItemNotes(ctx, item.id, "note");
    const plan = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_B, EX_PRIVATE], isPublic: false });
    expect(exerciseDeleteImpact(db, EX_B)).toEqual({ workouts: 1, plans: 1 });
    deleteExercise(ctx, EX_B);
    expect([countOf(db, workoutItems), countOf(db, workoutSets), countOf(db, pendingNotes)]).toEqual([0, 0, 0]);
    expect(getPlan(db, plan.id)?.items.map((i) => i.exerciseId)).toEqual([EX_PRIVATE]);
    expect(getWorkout(db, w.id)).not.toBeNull();
  });
});

describe("plans", () => {
  it("audience: set on any plan, untouched when an update omits it, kept by a copy (ADR 060)", () => {
    const { db, ctx } = world({ isAdmin: true });
    const plain = createPlan(ctx, { name: "Bez odbiorcy", exerciseIds: [EX_A], isPublic: false });
    expect(plain.audience).toBeNull();
    const own = createPlan(ctx, { name: "Mój plan", exerciseIds: [EX_A], isPublic: false, audience: "MALE" });
    expect(own.audience).toBe("MALE");
    updatePlan(ctx, own.id, { name: "Mój plan 2" });
    expect(getPlan(db, own.id)?.audience).toBe("MALE");
    updatePlan(ctx, own.id, { audience: "FEMALE" });
    expect(getPlan(db, own.id)?.audience).toBe("FEMALE");
    expect(duplicatePlan(ctx, own.id, "Kopia planu").audience).toBe("FEMALE");
    expect(outboxOps(db).map((o) => o.audience)).toEqual([undefined, "MALE", undefined, "FEMALE", undefined]);
    expectWireValid(db);
  });

  it("create: validations (name, ids, existing exercises, public needs global ones, unique name)", () => {
    const { db, ctx } = world();
    expect(() => createPlan(ctx, { name: "ab", exerciseIds: [EX_A], isPublic: false })).toThrow("Nazwa planu musi mieć co najmniej 3 znaki");
    expect(() => createPlan(ctx, { name: "Plan A", exerciseIds: [], isPublic: false })).toThrow("Dodaj co najmniej 1 ćwiczenie");
    expect(() => createPlan(ctx, { name: "Plan A", exerciseIds: ["nope"], isPublic: false })).toThrow("Nie znaleziono ćwiczeń: nope");
    expect(() => createPlan(ctx, { name: "Plan A", exerciseIds: [EX_PRIVATE], isPublic: true })).toThrow("Cannot make plan public: contains private exercises (Mine)");
    expect(() => createPlan(ctx, { name: "Plan A", exerciseIds: [EX_A], isPublic: false, isGlobal: true })).toThrow("Tylko administrator może tworzyć plany globalne");
    createPlan(ctx, { name: "Plan A", shortName: "PA", exerciseIds: [EX_A, EX_B], isPublic: true });
    expect(() => createPlan(ctx, { name: "Plan A", exerciseIds: [EX_A], isPublic: false })).toThrow("Plan with this name already exists");
    expect(countOf(db, plans)).toBe(1);
    expect(getPlan(db, outboxOps(db)[0]!.id as string)?.items.map((i) => [i.exerciseId, i.orderInPlan])).toEqual([[EX_A, 0], [EX_B, 1]]);
    expect(outboxOps(db)).toHaveLength(1);
    expect(outboxOps(db)[0]).toMatchObject({ type: "plan.create", name: "Plan A", shortName: "PA", exerciseIds: [EX_A, EX_B], isPublic: true });
    expectWireValid(db);
  });

  it("update replaces items, checks name and public rules, sends only changed fields", () => {
    const { db, ctx } = world();
    const p = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_A], isPublic: false });
    createPlan(ctx, { name: "Plan B", exerciseIds: [EX_A], isPublic: false });
    expect(() => updatePlan(ctx, p.id, { name: "Plan B" })).toThrow("Plan with this name already exists");
    updatePlan(ctx, p.id, { exerciseIds: [EX_PRIVATE, EX_A] });
    expect(() => updatePlan(ctx, p.id, { isPublic: true })).toThrow("Cannot make plan public");
    updatePlan(ctx, p.id, { name: "Plan A2", shortName: null });
    expect(getPlan(db, p.id)).toMatchObject({ name: "Plan A2", shortName: null });
    expect(getPlan(db, p.id)?.items.map((i) => i.exerciseId)).toEqual([EX_PRIVATE, EX_A]);
    expect(outboxOps(db).at(-1)).toEqual(expect.objectContaining({ type: "plan.update", name: "Plan A2", shortName: null }));
    expect(outboxOps(db).at(-1)).not.toHaveProperty("exerciseIds");
    expectWireValid(db);
  });

  it("delete cascades items; workouts keep existing and lose workoutPlanId", () => {
    const { db, ctx } = world();
    const p = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_A], isPublic: false });
    const w = createWorkout(ctx, { workoutPlanId: p.id });
    deletePlan(ctx, p.id);
    expect(countOf(db, plans) + countOf(db, planItems)).toBe(0);
    expect(getWorkout(db, w.id)?.workoutPlanId).toBeNull();
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "plan.delete", id: p.id });
    expectWireValid(db);
  });

  it("duplicate names the copy '(kopia)', '(kopia 2)', private, items in order", () => {
    const { db, ctx } = world();
    const p = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_B, EX_A], isPublic: true });
    const c1 = duplicatePlan(ctx, p.id);
    const c2 = duplicatePlan(ctx, p.id);
    expect([c1.name, c2.name]).toEqual(["Plan A (kopia)", "Plan A (kopia 2)"]);
    expect(c1).toMatchObject({ isPublic: false, creatorUserId: ctx.userId });
    expect(c1.items.map((i) => i.exerciseId)).toEqual([EX_B, EX_A]);
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "plan.duplicate", id: c2.id, sourceId: p.id, name: "Plan A (kopia 2)" });
    expectWireValid(db);
  });

  it("duplicate takes the name the user typed, trimmed; a taken or too short one is refused (#402)", () => {
    const { db, ctx } = world();
    const p = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_A], isPublic: false });
    const c = duplicatePlan(ctx, p.id, "  Mój plan  ");
    expect(c).toMatchObject({ name: "Mój plan", isPublic: false, creatorUserId: ctx.userId });
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "plan.duplicate", id: c.id, sourceId: p.id, name: "Mój plan" });
    expect(() => duplicatePlan(ctx, p.id, "Mój plan")).toThrow();
    expect(() => duplicatePlan(ctx, p.id, "ab")).toThrow();
    expectWireValid(db);
  });

  it("plan with days (ADR 065): create and edit carry the day fields; null ungroups; the ops pass the wire schema", () => {
    const { db, ctx } = world();
    const g = "bbbbbbbb-0000-4000-8000-000000000001";
    const d = createPlan(ctx, { name: "Split - Góra", exerciseIds: [EX_A], isPublic: false, programId: g, programName: "Split", dayName: "Góra", dayOrder: 0 });
    expect(d).toMatchObject({ programId: g, programName: "Split", dayName: "Góra", dayOrder: 0 });
    updatePlan(ctx, d.id, { name: "Góra" , programId: null, programName: null, dayName: null, dayOrder: null });
    expect(getPlan(db, d.id)).toMatchObject({ name: "Góra", programId: null, dayName: null });
    updatePlan(ctx, d.id, { shortName: "G" });
    expect(outboxOps(db).at(-1)).not.toHaveProperty("programId");
    expect(outboxOps(db).at(-2)).toMatchObject({ type: "plan.update", programId: null, dayOrder: null });
    expectWireValid(db);
  });

  it("extra day (ADR 070): dayOptional is stored and queued with plan.update, without a new version", () => {
    const { db, ctx } = world();
    const g = "bbbbbbbb-0000-4000-8000-000000000002";
    const d = createPlan(ctx, { name: "FBW - C", exerciseIds: [EX_A], isPublic: false, programId: g, programName: "FBW", dayName: "C", dayOrder: 2 });
    expect(d.dayOptional).toBe(false);
    updatePlan(ctx, d.id, { dayOptional: true });
    expect(getPlan(db, d.id)).toMatchObject({ dayOptional: true, currentVersion: 1 });
    expect(outboxOps(db).at(-1)).toEqual(expect.objectContaining({ type: "plan.update", id: d.id, dayOptional: true }));
    expect(outboxOps(db).at(-1)).not.toHaveProperty("name");
    expect(operationSchema.safeParse(outboxOps(db).at(-1)).error).toBeUndefined();
    expectWireValid(db);
  });

  it("outside the weekly goal (ADR 125): one value per plan; a workout takes it at its start and keeps it", () => {
    const { db, ctx } = world();
    const g = "bbbbbbbb-0000-4000-8000-000000000003";
    const day = (name: string, dayOrder: number, exerciseId: string) => createPlan(ctx, { name: `FBW - ${name}`, exerciseIds: [exerciseId], isPublic: false, programId: g, programName: "FBW", dayName: name, dayOrder });
    const [a, b] = [day("A", 0, EX_A), day("B", 1, EX_B)];
    const before = createWorkout(ctx, { workoutPlanId: b.id });
    updatePlan(ctx, a.id, { outsideGoal: true });
    // The server writes it to every day itself, so one change is enough.
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "plan.update", id: a.id, outsideGoal: true });
    expect([a.id, b.id, day("C", 2, EX_A).id].map((id) => getPlan(db, id)!.outsideGoal)).toEqual([true, true, true]);
    const after = createWorkout(ctx, { workoutPlanId: b.id });
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "workout.create", outsideGoal: true });
    updatePlan(ctx, a.id, { outsideGoal: false });
    expect([before.id, after.id, createWorkout(ctx).id].map((id) => getWorkout(db, id)!.outsideGoal)).toEqual([false, true, false]);
    updateWorkout(ctx, after.id, { outsideGoal: false });
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "workout.update", id: after.id, outsideGoal: false });
    expect(getWorkout(db, after.id)!.outsideGoal).toBe(false);
    expectWireValid(db);
  });

  it("a copy keeps the source's weekly goal choice unless another one is given (ADR 125)", () => {
    const { db, ctx } = world();
    const p = createPlan(ctx, { name: "Brzuch", exerciseIds: [EX_A], isPublic: false, outsideGoal: true });
    expect([duplicatePlan(ctx, p.id), duplicatePlan(ctx, p.id, "Drugi", false)].map((c) => c.outsideGoal)).toEqual([true, false]);
    const [copy] = duplicateProgram(ctx, [p.id], "Nowy", undefined, false);
    expect(copy!.outsideGoal).toBe(false);
    // Into a plan that is already there: its value wins.
    updatePlan(ctx, copy!.id, { outsideGoal: true, dayName: "A" });
    expect(createPlan(ctx, { name: "Nowy - B", exerciseIds: [EX_B], isPublic: false, programId: copy!.programId, outsideGoal: false }).outsideGoal).toBe(true);
    expectWireValid(db);
  });

  it("duplicateProgram copies every day into one new plan, named '<plan> - <day>', days and order kept", () => {
    const { db, ctx } = world();
    const g = "bbbbbbbb-0000-4000-8000-000000000002";
    const a = createPlan(ctx, { name: "FBW - Trening A", exerciseIds: [EX_A], isPublic: false, programId: g, programName: "FBW", dayName: "Trening A", dayOrder: 0 });
    const b = createPlan(ctx, { name: "FBW - Trening B", exerciseIds: [EX_B], isPublic: false, programId: g, programName: "FBW", dayName: "Trening B", dayOrder: 1 });
    const copies = duplicateProgram(ctx, [a.id, b.id], " Mój FBW ");
    expect(copies.map((c) => [c.name, c.dayName, c.dayOrder, c.programName])).toEqual([
      ["Mój FBW - Trening A", "Trening A", 0, "Mój FBW"],
      ["Mój FBW - Trening B", "Trening B", 1, "Mój FBW"],
    ]);
    expect(copies[0]!.programId).toBe(copies[1]!.programId);
    expect(copies[0]!.programId).not.toBe(g);
    expect(outboxOps(db).slice(-2)).toEqual([
      expect.objectContaining({ type: "plan.duplicate", sourceId: a.id, programId: copies[0]!.programId, programName: "Mój FBW" }),
      expect.objectContaining({ type: "plan.duplicate", sourceId: b.id, programId: copies[0]!.programId }),
    ]);
    // A taken day name stops the whole copy.
    const before = countOf(db, plans);
    expect(() => duplicateProgram(ctx, [a.id, b.id], "Mój FBW")).toThrow();
    expect(countOf(db, plans)).toBe(before);
    expectWireValid(db);
  });

  describe("alternatives (#295)", () => {
    const EX_C = "aaaaaaaa-0000-4000-8000-000000000004";
    const altWorld = () => {
      const w = world();
      seedExercise(w.db, EX_C, "Leg press", null);
      return w;
    };

    it("create stores them, reads their names and sends them in plan.create", () => {
      const { db, ctx } = altWorld();
      const p = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_A, EX_B], alternatives: { [EX_B]: [EX_C, EX_A] }, isPublic: false });
      expect(p.items.map((i) => [i.exerciseId, i.alternativeExerciseIds, i.alternatives?.map((a) => a.name)])).toEqual([
        [EX_A, [], []],
        [EX_B, [EX_C, EX_A], ["Leg press", "Bench"]],
      ]);
      expect(outboxOps(db).at(-1)).toMatchObject({ type: "plan.create", alternatives: { [EX_B]: [EX_C, EX_A] } });
      expectWireValid(db);
    });

    it("create rejects what the server rejects", () => {
      const { ctx } = altWorld();
      const base = { name: "Plan A", exerciseIds: [EX_A, EX_B], isPublic: false };
      expect(() => createPlan(ctx, { ...base, alternatives: { [EX_C]: [EX_A] } })).toThrow("Alternatywa dotyczy ćwiczenia spoza planu");
      expect(() => createPlan(ctx, { ...base, alternatives: { [EX_A]: [EX_A] } })).toThrow("Ćwiczenie nie może być swoją alternatywą");
      expect(() => createPlan(ctx, { ...base, alternatives: { [EX_A]: [EX_B, EX_C, EX_PRIVATE] } })).toThrow("co najwyżej 2");
      expect(() => createPlan(ctx, { ...base, alternatives: { [EX_A]: [EX_C, EX_C] } })).toThrow("nie mogą się powtarzać");
      expect(() => createPlan(ctx, { ...base, alternatives: { [EX_A]: ["nope"] } })).toThrow("Nie znaleziono ćwiczeń: nope");
      expect(() => createPlan(ctx, { ...base, isPublic: true, alternatives: { [EX_A]: [EX_PRIVATE] } })).toThrow("Cannot make plan public");
    });

    it("update with the full map replaces them; without it exercises that stay keep theirs", () => {
      const { db, ctx } = altWorld();
      const p = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_A, EX_B], alternatives: { [EX_A]: [EX_C], [EX_B]: [EX_C] }, isPublic: false });
      updatePlan(ctx, p.id, { exerciseIds: [EX_B] });
      expect(getPlan(db, p.id)?.items.map((i) => [i.exerciseId, i.alternativeExerciseIds])).toEqual([[EX_B, [EX_C]]]);
      expect(outboxOps(db).at(-1)).not.toHaveProperty("alternatives");
      updatePlan(ctx, p.id, { exerciseIds: [EX_B, EX_A], alternatives: { [EX_B]: [], [EX_A]: [EX_PRIVATE] } });
      expect(getPlan(db, p.id)?.items.map((i) => [i.exerciseId, i.alternativeExerciseIds])).toEqual([[EX_B, []], [EX_A, [EX_PRIVATE]]]);
      updatePlan(ctx, p.id, { alternatives: { [EX_B]: [EX_C], [EX_A]: [] } });
      expect(getPlan(db, p.id)?.items.map((i) => [i.exerciseId, i.alternativeExerciseIds])).toEqual([[EX_B, [EX_C]], [EX_A, []]]);
      expect(outboxOps(db).at(-1)).toMatchObject({ type: "plan.update", alternatives: { [EX_B]: [EX_C], [EX_A]: [] } });
      expectWireValid(db);
    });

    it("duplicate copies them; ids of deleted exercises stay stored but are not read as alternatives", () => {
      const { db, ctx } = altWorld();
      const p = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_A], alternatives: { [EX_A]: [EX_PRIVATE, EX_C] }, isPublic: false });
      deleteExercise(ctx, EX_PRIVATE);
      const copy = duplicatePlan(ctx, p.id);
      expect(copy.items[0]?.alternativeExerciseIds).toEqual([EX_PRIVATE, EX_C]);
      expect(copy.items[0]?.alternatives).toEqual([{ id: EX_C, name: "Leg press" }]);
      expectWireValid(db);
    });
  });

  it("favorite / unfavorite queue ops only on change; tabs and picker list the right plans", () => {
    const { db, ctx } = world();
    const mine = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_A], isPublic: false });
    db.insert(plans).values({ id: "p-built", name: "Built", shortName: null, creatorUserId: null, isPublic: true, isFavorite: false, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "t" }).run();
    db.insert(plans).values({ id: "p-comm", name: "Comm", shortName: null, creatorUserId: "other", isPublic: true, isFavorite: false, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "t" }).run();
    db.insert(plans).values({ id: "p-priv", name: "Their private", shortName: null, creatorUserId: "other", isPublic: false, isFavorite: false, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "t" }).run();
    expect(listPlans(db, "mine", ctx.userId).map((p) => p.id)).toEqual([mine.id]);
    expect(listPlans(db, "builtin", ctx.userId).map((p) => p.id)).toEqual(["p-built"]);
    expect(listPlans(db, "community", ctx.userId).map((p) => p.id)).toEqual(["p-comm"]);
    setPlanFavorite(ctx, mine.id, true);
    setPlanFavorite(ctx, mine.id, true);
    expect(outboxOps(db).filter((o) => o.type === "plan.favorite")).toHaveLength(1);
    setPlanFavorite(ctx, mine.id, false);
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "plan.unfavorite", id: mine.id });
    expectWireValid(db);
  });
});

describe("one action = one transaction", () => {
  // Failing id generation after the data change (the opId is generated last) proves the rollback.
  const failingCtx = (ctx: Ctx, failOnCall: number): Ctx => {
    let calls = 0;
    return {
      ...ctx,
      newId: () => {
        calls += 1;
        if (calls === failOnCall) throw new Error("boom");
        return ctx.newId();
      },
    };
  };

  it("createWorkout: failure after the insert leaves no workout, no pointer change, no op", () => {
    const { db, ctx } = world();
    const before = createWorkout(ctx, {});
    expect(() => createWorkout(failingCtx(ctx, 2), {})).toThrow("boom");
    expect(countOf(db, workouts)).toBe(1);
    expect(countOf(db, outbox)).toBe(1);
    expect(getActiveWorkoutId(db)).toBe(before.id);
  });

  it("addItem: pending note is not consumed when the action fails", () => {
    const { db, ctx } = world();
    const w = createWorkout(ctx, {});
    db.insert(pendingNotes).values({ id: "pn", exerciseId: EX_A, note: "keep", updatedAt: "t" }).run();
    expect(() => addItem(failingCtx(ctx, 2), w.id, EX_A)).toThrow("boom");
    expect(getPendingNote(db, EX_A)).toBe("keep");
    expect(countOf(db, workoutItems)).toBe(0);
    expect(countOf(db, outbox)).toBe(1);
  });

  it("completeWorkout: failure leaves the workout DRAFT, pointer and notes untouched", () => {
    const { db, ctx } = world();
    const w = createWorkout(ctx, {});
    const item = addItem(ctx, w.id, EX_A);
    addSet(ctx, item.id, { weight: 1, repetitions: 1 });
    updateItemNotes(ctx, item.id, "x");
    db.delete(pendingNotes).run();
    const ops = countOf(db, outbox);
    expect(() => completeWorkout(failingCtx(ctx, 2), w.id, 1)).toThrow("boom"); // 1st id = pending note, 2nd = op id
    expect(getWorkout(db, w.id)?.status).toBe("DRAFT");
    expect(getActiveWorkoutId(db)).toBe(w.id);
    expect(countOf(db, pendingNotes)).toBe(0);
    expect(countOf(db, outbox)).toBe(ops);
  });

  it("deletePlan: failure keeps plan, items and the workout's plan reference", () => {
    const { db, ctx } = world();
    const p = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_A], isPublic: false });
    const w = createWorkout(ctx, { workoutPlanId: p.id });
    expect(() => deletePlan(failingCtx(ctx, 1), p.id)).toThrow("boom");
    expect(countOf(db, plans)).toBe(1);
    expect(countOf(db, planItems)).toBe(1);
    expect(getWorkout(db, w.id)?.workoutPlanId).toBe(p.id);
  });

  it("a rejected validation queues nothing", () => {
    const { db, ctx } = world();
    const n = countOf(db, outbox);
    expect(() => createPlan(ctx, { name: "x", exerciseIds: [EX_A], isPublic: false })).toThrow(ValidationError);
    expect(countOf(db, outbox)).toBe(n);
  });
});

describe("timestamps", () => {
  it("every action uses one clock reading for the row and the op", () => {
    const { db } = world();
    const ctx = testCtx(db, "u1", "2026-05-05T08:00:00.000Z");
    const w = createWorkout(ctx, {});
    expect(outboxOps(db)[0]).toMatchObject({ at: w.createdAt, startedAt: w.createdAt });
    expect(w.updatedAt).toBe(w.createdAt);
  });

  describe("supersets (#341)", () => {
    const EX_C = "aaaaaaaa-0000-4000-8000-000000000004";
    const EX_D = "aaaaaaaa-0000-4000-8000-000000000005";
    const G = "bbbbbbbb-0000-4000-8000-000000000001";
    const ssWorld = () => {
      const w = world();
      seedExercise(w.db, EX_C, "Leg press", null);
      seedExercise(w.db, EX_D, "Dips", null);
      return w;
    };
    const groups = (db: Ctx["db"], workoutId: string) => getWorkout(db, workoutId)!.items.map((i) => [i.exerciseId, i.supersetGroup ?? null]);

    it("plan create/update send supersetGroups (non-null entries), keep them when omitted, clear with {}", () => {
      const { db, ctx } = ssWorld();
      const p = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_A, EX_B, EX_C], supersetGroups: { [EX_B]: G, [EX_C]: G }, isPublic: false });
      expect(p.items.map((i) => i.supersetGroup)).toEqual([null, G, G]);
      expect(outboxOps(db).at(-1)).toMatchObject({ type: "plan.create", supersetGroups: { [EX_B]: G, [EX_C]: G } });
      updatePlan(ctx, p.id, { name: "Plan B" });
      expect(getPlan(db, p.id)?.items.map((i) => i.supersetGroup)).toEqual([null, G, G]);
      expect(outboxOps(db).at(-1)).not.toHaveProperty("supersetGroups");
      updatePlan(ctx, p.id, { supersetGroups: {} });
      expect(getPlan(db, p.id)?.items.map((i) => i.supersetGroup)).toEqual([null, null, null]);
      expect(outboxOps(db).at(-1)).toMatchObject({ type: "plan.update", supersetGroups: {} });
      expect(() => createPlan(ctx, { name: "Plan C", exerciseIds: [EX_A, EX_B], supersetGroups: { [EX_A]: G }, isPublic: false })).toThrow("dokładnie dwa");
      expectWireValid(db);
    });

    it("duplicating a plan keeps its pairs", () => {
      const { ctx } = ssWorld();
      const p = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_A, EX_B], supersetGroups: { [EX_A]: G, [EX_B]: G }, isPublic: false });
      expect(duplicatePlan(ctx, p.id).items.map((i) => i.supersetGroup)).toEqual([G, G]);
    });

    it("adding a paired plan exercise adds both with the group (item.add carries it); never twice", () => {
      const { db, ctx } = ssWorld();
      const p = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_C, EX_A, EX_B], supersetGroups: { [EX_A]: G, [EX_B]: G }, isPublic: false });
      const w = createWorkout(ctx, { workoutPlanId: p.id });
      addExerciseWithPair(ctx, w.id, EX_B);
      expect(groups(db, w.id)).toEqual([[EX_B, G], [EX_A, G]]);
      expect(outboxOps(db).filter((o) => o.type === "item.add").map((o) => o.supersetGroup)).toEqual([G, G]);
      addExerciseWithPair(ctx, w.id, EX_A); // partner already there: only itself
      expect(groups(db, w.id).length).toBe(3);
      expectWireValid(db);
      const w2 = createWorkout(ctx, { workoutPlanId: p.id });
      addExercisesWithPairs(ctx, w2.id, [EX_C, EX_A, EX_B]);
      expect(groups(db, w2.id)).toEqual([[EX_C, null], [EX_A, G], [EX_B, G]]);
    });

    it("an alternative of a paired exercise takes its group and brings the partner; without a plan nothing is carried", () => {
      const { db, ctx } = ssWorld();
      const p = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_A, EX_B], alternatives: { [EX_A]: [EX_C] }, supersetGroups: { [EX_A]: G, [EX_B]: G }, isPublic: false });
      const w = createWorkout(ctx, { workoutPlanId: p.id });
      addExerciseWithPair(ctx, w.id, EX_C);
      expect(groups(db, w.id)).toEqual([[EX_C, G], [EX_B, G]]);
      const item = getWorkout(db, w.id)!.items[0]!;
      swapItem(ctx, item.id, EX_A); // back to the plan exercise: pairs with the partner still there, in its old place
      expect(groups(db, w.id)).toEqual([[EX_A, G], [EX_B, G]]);
      const free = createWorkout(ctx, {});
      addExerciseWithPair(ctx, free.id, EX_A);
      expect(groups(db, free.id)).toEqual([[EX_A, null]]);
    });

    it("linking writes item.update { id, supersetGroup } for both items, unlinking clears both; the plan is untouched", () => {
      const { db, ctx } = ssWorld();
      const p = createPlan(ctx, { name: "Plan A", exerciseIds: [EX_A, EX_B], isPublic: false });
      const w = createWorkout(ctx, { workoutPlanId: p.id });
      const [a, b, c] = [EX_A, EX_B, EX_C].map((e) => addItem(ctx, w.id, e));
      const before = outboxOps(db).length;
      linkItems(ctx, a!.id, c!.id); // not neighbours: fine
      const ops = outboxOps(db).slice(before);
      expect(ops).toHaveLength(2);
      expect(ops.map((o) => [o.type, o.id])).toEqual([["item.update", a!.id], ["item.update", c!.id]]);
      const g = getWorkout(db, w.id)!.items.find((i) => i.id === a!.id)!.supersetGroup;
      expect(g).toBeTruthy();
      expect(ops.every((o) => o.supersetGroup === g && Object.keys(o).filter((k) => !["type", "at", "opId"].includes(k)).length === 2)).toBe(true);
      expect(getPlan(db, p.id)?.items.map((i) => i.supersetGroup)).toEqual([null, null]);
      expect(() => linkItems(ctx, a!.id, b!.id)).toThrow(ValidationError); // a is in a pair already
      unlinkItemSuperset(ctx, c!.id);
      expect(groups(db, w.id).map((r) => r[1])).toEqual([null, null, null]);
      expect(outboxOps(db).slice(-2).map((o) => o.supersetGroup)).toEqual([null, null]);
      expectWireValid(db);
    });

    it("pairing with an exercise that is not in the workout adds it with the new group", () => {
      const { db, ctx } = ssWorld();
      const w = createWorkout(ctx, {});
      const a = addItem(ctx, w.id, EX_A);
      addItemPairedWith(ctx, a.id, EX_D);
      const rows = getWorkout(db, w.id)!.items;
      expect(rows.map((r) => r.exerciseId)).toEqual([EX_A, EX_D]);
      expect(rows[0]!.supersetGroup).toBeTruthy();
      expect(rows[1]!.supersetGroup).toBe(rows[0]!.supersetGroup);
      expect(outboxOps(db).slice(-2).map((o) => o.type)).toEqual(["item.add", "item.update"]);
      expectWireValid(db);
    });
  });
});
