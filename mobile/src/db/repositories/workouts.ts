import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { completionError, ValidationError } from "../../domain/validation";
import { withOwnMeasure } from "../../domain/timedSets";
import type { Workout, WorkoutItem, WorkoutPlan, WorkoutSet } from "../../domain/types";
import { exercises, profile, workoutItems, workoutSets, workouts } from "../schema";
import { act, type Ctx, type Db } from "../types";
import { emit, emptyToNull, forChunks, inChunks, NotFoundLocalError } from "./common";
import { getDefaultGym } from "./gyms";
import { restorePendingNote, syncPendingNote } from "./notes";
import { getPlan } from "./plans";
import { getProfile, setActiveWorkoutPointer } from "./profile";

type WorkoutRow = typeof workouts.$inferSelect;

// ---- reads ----

function hydrate(db: Db, rows: WorkoutRow[]): Workout[] {
  if (rows.length === 0) return [];
  const own = getProfile(db)?.timedExercises;
  const items = inChunks(
    rows.map((r) => r.id),
    (c) => db.select().from(workoutItems).where(inArray(workoutItems.workoutId, c)).orderBy(asc(workoutItems.orderInWorkout)).all(),
  );
  const sets = inChunks(
    items.map((i) => i.id),
    (c) => db.select().from(workoutSets).where(inArray(workoutSets.itemId, c)).orderBy(asc(workoutSets.setNumber), asc(workoutSets.createdAt)).all(),
  );
  const exs = new Map(
    inChunks(
      [...new Set(items.map((i) => i.exerciseId))],
      (c) => withOwnMeasure(db.select().from(exercises).where(inArray(exercises.id, c)).all(), own),
    ).map((e) => [e.id, e]),
  );

  const setsByItem = new Map<string, WorkoutSet[]>();
  for (const s of sets) {
    const list = setsByItem.get(s.itemId) ?? [];
    list.push(s);
    setsByItem.set(s.itemId, list);
  }
  const itemsByWorkout = new Map<string, WorkoutItem[]>();
  for (const i of items) {
    const ex = exs.get(i.exerciseId);
    const item: WorkoutItem = {
      ...i,
      exercise: {
        id: i.exerciseId,
        // The exercise row can be missing only transiently (pull order); keep the item readable.
        name: ex?.name ?? "",
        muscleGroups: ex?.muscleGroups ?? [],
        primaryMuscleGroups: ex?.primaryMuscleGroups ?? [],
        muscles: ex?.muscles ?? [],
        primaryMuscles: ex?.primaryMuscles ?? [],
        compound: ex?.compound ?? null,
        timed: ex?.timed ?? false,
        equipment: ex?.equipment ?? null,
        description: ex?.description ?? null,
        photos: ex?.photos ?? [],
      },
      sets: setsByItem.get(i.id) ?? [],
    };
    const list = itemsByWorkout.get(i.workoutId) ?? [];
    list.push(item);
    itemsByWorkout.set(i.workoutId, list);
  }
  return rows.map((r) => ({ ...r, items: itemsByWorkout.get(r.id) ?? [] }));
}

/** Like GET /api/workouts: newest `workoutDate` first (creation time breaks same-day ties). */
export function listWorkouts(db: Db, opts: { status?: "DRAFT" | "COMPLETED"; limit?: number; offset?: number } = {}): Workout[] {
  const q = db
    .select()
    .from(workouts)
    .where(opts.status ? eq(workouts.status, opts.status) : undefined)
    .orderBy(desc(workouts.workoutDate), desc(workouts.createdAt))
    .limit(opts.limit ?? -1)
    .offset(opts.offset ?? 0);
  return hydrate(db, q.all());
}

/** Completed workouts started from a plan, with their set counts: what "Historia" of the plan lists per version (ADR 046). */
export function listPlanWorkouts(db: Db, planId: string) {
  const rows = db
    .select({ id: workouts.id, workoutDate: workouts.workoutDate, workoutName: workouts.workoutName, workoutPlanVersion: workouts.workoutPlanVersion })
    .from(workouts)
    .where(and(eq(workouts.workoutPlanId, planId), eq(workouts.status, "COMPLETED")))
    .orderBy(desc(workouts.workoutDate))
    .all();
  const items = inChunks(
    rows.map((r) => r.id),
    (c) => db.select({ id: workoutItems.id, workoutId: workoutItems.workoutId }).from(workoutItems).where(inArray(workoutItems.workoutId, c)).all(),
  );
  const workoutOfItem = new Map(items.map((i) => [i.id, i.workoutId]));
  const sets = inChunks(
    items.map((i) => i.id),
    (c) => db.select({ itemId: workoutSets.itemId }).from(workoutSets).where(and(inArray(workoutSets.itemId, c), eq(workoutSets.warmUp, false))).all(),
  );
  const counts = new Map<string, number>();
  for (const s of sets) {
    const w = workoutOfItem.get(s.itemId);
    if (w) counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return rows.map((r) => ({ ...r, setCount: counts.get(r.id) ?? 0 }));
}

export function getWorkout(db: Db, id: string): Workout | null {
  const row = db.select().from(workouts).where(eq(workouts.id, id)).get();
  return row ? (hydrate(db, [row])[0] ?? null) : null;
}

/** The plan a workout follows: a running one keeps the day it started with, whatever a coach sent meanwhile (ADR 074). */
export function planOfWorkout(db: Db, workoutId: string): WorkoutPlan | null {
  const w = db.select().from(workouts).where(eq(workouts.id, workoutId)).get();
  if (w?.status === "DRAFT" && w.startPlan) return w.startPlan;
  return w?.workoutPlanId ? getPlan(db, w.workoutPlanId) : null;
}

/**
 * Active workout id with the server's self-healing: a pointer to a missing or COMPLETED workout is cleared.
 * This is a read-time repair of derived state, not a user action (no outbox).
 */
export function getActiveWorkoutId(db: Db): string | null {
  const p = db.select().from(profile).limit(1).get();
  const id = p?.activeWorkoutId;
  if (!p || !id) return null;
  const w = db.select({ status: workouts.status }).from(workouts).where(eq(workouts.id, id)).get();
  if (!w || w.status === "COMPLETED") {
    setActiveWorkoutPointer(db, p.id, null);
    return null;
  }
  return id;
}

/** Whether the user has ever finished a workout, without reading the whole history. */
export function hasFinishedWorkout(db: Db): boolean {
  return db.select({ id: workouts.id }).from(workouts).where(eq(workouts.status, "COMPLETED")).limit(1).get() !== undefined;
}

export function getActiveWorkout(db: Db): Workout | null {
  const id = getActiveWorkoutId(db);
  return id ? getWorkout(db, id) : null;
}

// ---- writes (PLAN 5.2) ----

export interface CreateWorkoutInput {
  /** ISO datetime; defaults to now. */
  workoutDate?: string;
  workoutName?: string | null;
  gymName?: string | null;
  /** undefined = the default gym when creating, unchanged when updating; null = no linked gym. */
  gymId?: string | null;
  workoutPlanId?: string | null;
}

/** Always creates a new workout and makes it the active one; an older draft stays a DRAFT (PLAN 5.5). */
export function createWorkout(ctx: Ctx, input: CreateWorkoutInput = {}): Workout {
  return act(ctx, (tx, at) => {
    const plan = input.workoutPlanId ? getPlan(tx, input.workoutPlanId) : null;
    if (input.workoutPlanId && !plan) throw new NotFoundLocalError("Nie znaleziono planu");
    const planVersion = plan ? (plan.currentVersion ?? 1) : null;
    const defaultGym = input.gymId === undefined && !input.gymName ? getDefaultGym(tx) : null;
    const id = ctx.newId();
    const row: WorkoutRow = {
      id,
      userId: ctx.userId,
      workoutDate: input.workoutDate ?? at,
      status: "DRAFT",
      workoutName: emptyToNull(input.workoutName),
      gymName: defaultGym?.name ?? emptyToNull(input.gymName),
      gymId: defaultGym?.id ?? input.gymId ?? null,
      location: null,
      workoutNotes: null,
      durationSeconds: null,
      workoutPlanId: input.workoutPlanId ?? null,
      workoutPlanVersion: planVersion,
      outsideGoal: false, // unused since ADR 130
      skippedPlanExerciseIds: [],
      startPlan: plan,
      createdAt: at,
      updatedAt: at,
    };
    tx.insert(workouts).values(row).run();
    setActiveWorkoutPointer(tx, ctx.userId, id);
    emit(ctx, tx, at, "workout.create", "workout", id, {
      id,
      workoutDate: row.workoutDate,
      ...(row.workoutName && { workoutName: row.workoutName }),
      ...(row.gymName && { gymName: row.gymName }),
      ...(row.gymId && { gymId: row.gymId }),
      ...(row.workoutPlanId && { workoutPlanId: row.workoutPlanId, workoutPlanVersion: planVersion }),
      startedAt: at,
    });
    return { ...row, items: [] };
  });
}

export interface UpdateWorkoutInput {
  workoutDate?: string;
  workoutName?: string | null;
  gymName?: string | null;
  /** undefined = the default gym when creating, unchanged when updating; null = no linked gym. */
  gymId?: string | null;
  workoutNotes?: string | null;
  durationSeconds?: number;
  /** A corrected start; kept in `createdAt`, as on the server. */
  startedAt?: string;
}

export function updateWorkout(ctx: Ctx, id: string, patch: UpdateWorkoutInput): void {
  act(ctx, (tx, at) => {
    requireWorkout(tx, id);
    const fields = {
      ...(patch.workoutDate !== undefined && { workoutDate: patch.workoutDate }),
      ...(patch.workoutName !== undefined && { workoutName: emptyToNull(patch.workoutName) }),
      ...(patch.gymName !== undefined && { gymName: emptyToNull(patch.gymName) }),
      ...(patch.gymId !== undefined && { gymId: patch.gymId }),
      ...(patch.workoutNotes !== undefined && { workoutNotes: emptyToNull(patch.workoutNotes) }),
      ...(patch.durationSeconds !== undefined && { durationSeconds: patch.durationSeconds }),
    };
    const { startedAt } = patch;
    tx.update(workouts).set({ ...fields, ...(startedAt && { createdAt: startedAt }), updatedAt: at }).where(eq(workouts.id, id)).run();
    emit(ctx, tx, at, "workout.update", "workout", id, { id, ...fields, ...(startedAt && { startedAt }) });
  });
}

/**
 * Completes a workout: status, pending-note carry-over of every item's note (server `updateWorkout`),
 * clears the active pointer if it points here. `force` skips the completion rule (abandoned-workout dialog, D-24).
 */
export function completeWorkout(ctx: Ctx, id: string, durationSeconds: number, opts: { force?: boolean } = {}): void {
  act(ctx, (tx, at) => {
    const w = getWorkout(tx, id);
    if (!w) throw new NotFoundLocalError("Trening nie znaleziony");
    if (w.status === "COMPLETED") return;
    if (!opts.force) {
      const err = completionError(w);
      if (err) throw new ValidationError(err);
    }
    tx.update(workouts).set({ status: "COMPLETED", durationSeconds, startPlan: null, updatedAt: at }).where(eq(workouts.id, id)).run();
    for (const item of w.items) syncPendingNote(tx, ctx.newId, item.exerciseId, item.notes, at);
    const p = tx.select().from(profile).where(eq(profile.id, ctx.userId)).get();
    if (p?.activeWorkoutId === id) setActiveWorkoutPointer(tx, ctx.userId, null);
    emit(ctx, tx, at, "workout.complete", "workout", id, { id, durationSeconds });
  });
}

/** "Wróć do treningu" (ADR 089): a finished workout is the one in progress again, following its plan as it is now. */
export function reopenWorkout(ctx: Ctx, id: string): void {
  act(ctx, (tx, at) => {
    const w = requireWorkout(tx, id);
    if (w.status !== "COMPLETED") return;
    const startPlan = w.workoutPlanId ? getPlan(tx, w.workoutPlanId) : null;
    tx.update(workouts).set({ status: "DRAFT", startPlan, updatedAt: at }).where(eq(workouts.id, id)).run();
    setActiveWorkoutPointer(tx, ctx.userId, id);
    emit(ctx, tx, at, "workout.reopen", "workout", id, { id });
  });
}

/** Cascade: items and their sets. Clears the active pointer if it points here. */
export function deleteWorkout(ctx: Ctx, id: string): void {
  act(ctx, (tx, at) => {
    const w = tx.select().from(workouts).where(eq(workouts.id, id)).get();
    const items = w && w.status !== "COMPLETED" ? tx.select().from(workoutItems).where(eq(workoutItems.workoutId, id)).all() : [];
    deleteWorkoutRows(tx, id);
    for (const i of items) restorePendingNote(tx, ctx.newId, i.exerciseId, i.previousNote, at);
    const p = tx.select().from(profile).where(eq(profile.id, ctx.userId)).get();
    if (p?.activeWorkoutId === id) setActiveWorkoutPointer(tx, ctx.userId, null);
    emit(ctx, tx, at, "workout.delete", "workout", id, { id });
  });
}

/** Local cascade only (also used when pull applies a delete). */
export function deleteWorkoutRows(tx: Db, id: string): void {
  const itemIds = tx.select({ id: workoutItems.id }).from(workoutItems).where(eq(workoutItems.workoutId, id)).all().map((r) => r.id);
  forChunks(itemIds, (c) => tx.delete(workoutSets).where(inArray(workoutSets.itemId, c)).run());
  tx.delete(workoutItems).where(eq(workoutItems.workoutId, id)).run();
  tx.delete(workouts).where(eq(workouts.id, id)).run();
}

export function skipPlanExercise(ctx: Ctx, workoutId: string, exerciseId: string): void {
  act(ctx, (tx, at) => {
    const w = requireWorkout(tx, workoutId);
    const plan = planOfWorkout(tx, workoutId);
    if (!plan) throw new ValidationError("Trening nie jest powiązany z planem");
    if (!plan.items.some((i) => i.exerciseId === exerciseId)) throw new ValidationError("Ćwiczenie nie należy do planu tego treningu");
    if (w.skippedPlanExerciseIds.includes(exerciseId)) return;
    tx.update(workouts)
      .set({ skippedPlanExerciseIds: [...w.skippedPlanExerciseIds, exerciseId], updatedAt: at })
      .where(eq(workouts.id, workoutId))
      .run();
    emit(ctx, tx, at, "workout.skipPlanExercise", "workout", workoutId, { id: workoutId, exerciseId });
  });
}

export function requireWorkout(db: Db, id: string): WorkoutRow {
  const w = db.select().from(workouts).where(eq(workouts.id, id)).get();
  if (!w) throw new NotFoundLocalError("Trening nie znaleziony");
  return w;
}
