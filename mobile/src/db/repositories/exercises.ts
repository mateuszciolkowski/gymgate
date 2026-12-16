import { desc, eq, inArray } from "drizzle-orm";
import { resolvePrimary } from "../../domain/primaryMuscles";
import { validateExercise, ValidationError } from "../../domain/validation";
import { exercises, pendingNotes, planItems, workoutItems, workoutSets } from "../schema";
import { act, type Ctx, type Db } from "../types";
import { emit, forChunks, NotFoundLocalError } from "./common";
import { getProfile } from "./profile";

export type ExerciseRow = typeof exercises.$inferSelect;

/** Newest first like GET /api/exercises. */
export function listExercises(db: Db): ExerciseRow[] {
  return db.select().from(exercises).orderBy(desc(exercises.createdAt)).all();
}

export function getExercise(db: Db, id: string): ExerciseRow | null {
  return db.select().from(exercises).where(eq(exercises.id, id)).get() ?? null;
}

export interface CreateExerciseInput {
  name: string;
  muscleGroups: string[];
  /** Primary groups among muscleGroups (ADR 017); missing = the first group. */
  primaryMuscleGroups?: string[];
  description?: string | null;
  /** Admin only: creates a built-in exercise (creator null). */
  isGlobal?: boolean;
}

export function createExercise(ctx: Ctx, input: CreateExerciseInput): ExerciseRow {
  validateExercise(input, "create");
  const isAdmin = getProfile(ctx.db)?.isAdmin ?? false;
  if (input.isGlobal && !isAdmin) throw new ValidationError("Brak uprawnień do tworzenia globalnych ćwiczeń");
  return act(ctx, (tx, at) => {
    const id = ctx.newId();
    const row: ExerciseRow = {
      id,
      name: input.name.trim(),
      muscleGroups: input.muscleGroups,
      primaryMuscleGroups: resolvePrimary(input.muscleGroups, input.primaryMuscleGroups),
      // Detailed fields come back from the server (ADR 029); until then exerciseMuscles() derives them.
      muscles: [],
      primaryMuscles: [],
      equipment: null,
      familyId: null,
      description: input.description || null,
      creatorUserId: input.isGlobal ? null : ctx.userId,
      photos: [],
      createdAt: at,
      updatedAt: at,
    };
    tx.insert(exercises).values(row).run();
    emit(ctx, tx, at, "exercise.create", "exercise", id, {
      id,
      name: row.name,
      muscleGroups: row.muscleGroups,
      primaryMuscleGroups: row.primaryMuscleGroups,
      ...(row.description && { description: row.description }),
      ...(input.isGlobal && { isGlobal: true }),
    });
    return row;
  });
}

export interface UpdateExerciseInput {
  name?: string;
  muscleGroups?: string[];
  primaryMuscleGroups?: string[];
  description?: string | null;
}

export function updateExercise(ctx: Ctx, id: string, patch: UpdateExerciseInput): ExerciseRow {
  validateExercise(patch, "update");
  return act(ctx, (tx, at) => {
    const current = getExercise(tx, id);
    if (!current) throw new NotFoundLocalError("Nie znaleziono ćwiczenia");
    const isAdmin = getProfile(tx)?.isAdmin ?? false;
    if (!isAdmin && current.creatorUserId !== ctx.userId) {
      throw new ValidationError("Możesz edytować tylko własne ćwiczenia");
    }
    const set = {
      ...(patch.name !== undefined && { name: patch.name.trim() }),
      // New legacy groups: drop the stale detailed muscles until the server sends the derived ones (ADR 029).
      ...(patch.muscleGroups !== undefined && { muscleGroups: patch.muscleGroups, muscles: [], primaryMuscles: [] }),
      ...((patch.muscleGroups !== undefined || patch.primaryMuscleGroups !== undefined) && {
        primaryMuscleGroups: resolvePrimary(patch.muscleGroups ?? current.muscleGroups, patch.primaryMuscleGroups, current.primaryMuscleGroups),
      }),
      ...(patch.description !== undefined && { description: patch.description || null }),
      updatedAt: at,
    };
    tx.update(exercises).set(set).where(eq(exercises.id, id)).run();
    // The cleared detailed fields stay local: the server derives them from the legacy groups.
    const { updatedAt: _u, muscles: _m, primaryMuscles: _p, ...fields } = set;
    emit(ctx, tx, at, "exercise.update", "exercise", id, { id, ...fields });
    return { ...current, ...set };
  });
}

/** What deleting the exercise takes with it (D-10 confirmation text). */
export function exerciseDeleteImpact(db: Db, id: string): { workouts: number; plans: number } {
  const items = db.select({ w: workoutItems.workoutId }).from(workoutItems).where(eq(workoutItems.exerciseId, id)).all();
  const plans = db.select({ p: planItems.planId }).from(planItems).where(eq(planItems.exerciseId, id)).all();
  return { workouts: new Set(items.map((i) => i.w)).size, plans: new Set(plans.map((p) => p.p)).size };
}

/** Cascade like the server: workout items (with sets), plan items, pending note. */
export function deleteExercise(ctx: Ctx, id: string): void {
  act(ctx, (tx, at) => {
    const current = getExercise(tx, id);
    if (!current) throw new NotFoundLocalError("Nie znaleziono ćwiczenia");
    const isAdmin = getProfile(tx)?.isAdmin ?? false;
    if (!isAdmin && current.creatorUserId !== ctx.userId) {
      throw new ValidationError("Możesz usuwać tylko własne ćwiczenia");
    }
    deleteExerciseRows(tx, id);
    emit(ctx, tx, at, "exercise.delete", "exercise", id, { id });
  });
}

/** Local cascade only (also used when pull applies a delete). */
export function deleteExerciseRows(tx: Db, id: string): void {
  const itemIds = tx.select({ id: workoutItems.id }).from(workoutItems).where(eq(workoutItems.exerciseId, id)).all().map((r) => r.id);
  forChunks(itemIds, (c) => tx.delete(workoutSets).where(inArray(workoutSets.itemId, c)).run());
  tx.delete(workoutItems).where(eq(workoutItems.exerciseId, id)).run();
  tx.delete(planItems).where(eq(planItems.exerciseId, id)).run();
  tx.delete(pendingNotes).where(eq(pendingNotes.exerciseId, id)).run();
  tx.delete(exercises).where(eq(exercises.id, id)).run();
}
