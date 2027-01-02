import { desc, eq, inArray } from "drizzle-orm";
import { MUSCLES, toLegacy } from "../../domain/muscles";
import { resolvePrimary } from "../../domain/primaryMuscles";
import { withOwnMeasure } from "../../domain/timedSets";
import { validateExercise, ValidationError } from "../../domain/validation";
import { exercises, pendingNotes, planItems, workoutItems, workoutSets } from "../schema";
import { act, type Ctx, type Db } from "../types";
import { emit, forChunks, NotFoundLocalError } from "./common";
import { getProfile } from "./profile";

export type ExerciseRow = typeof exercises.$inferSelect;

/** Newest first like GET /api/exercises; `timed` as this person measures it (ADR 128). */
export function listExercises(db: Db): ExerciseRow[] {
  return withOwnMeasure(db.select().from(exercises).orderBy(desc(exercises.createdAt)).all(), getProfile(db)?.timedExercises);
}

/** The same without this person's own choice of time or repetitions: for somebody else's account (D-231). */
export const listCatalogue = (db: Db): ExerciseRow[] => db.select().from(exercises).orderBy(desc(exercises.createdAt)).all();

export function getExercise(db: Db, id: string): ExerciseRow | null {
  return db.select().from(exercises).where(eq(exercises.id, id)).get() ?? null;
}

/** Detailed muscle fields (ADR 029): given muscles win, the legacy groups are derived from them. */
interface DetailedInput {
  muscles?: string[];
  /** Primary muscles among `muscles`; missing = the current ones, else the first muscle. */
  primaryMuscles?: string[];
  equipment?: string | null;
  /** Multi-joint or single-joint (ADR 030); null = derived from muscles. */
  compound?: boolean | null;
}

const MUSCLE_VALUES: ReadonlySet<string> = new Set(MUSCLES.map((m) => m.value));

/** The detailed muscles and the legacy groups old builds read, all four from the given muscles. */
function detailedMuscles(muscles: string[], requested?: string[], current?: string[]) {
  if (muscles.some((m) => !MUSCLE_VALUES.has(m))) throw new ValidationError("Nieprawidłowa grupa mięśniowa");
  const primary = resolvePrimary(muscles, requested, current);
  return { muscles, primaryMuscles: primary, muscleGroups: toLegacy(muscles), primaryMuscleGroups: toLegacy(primary) };
}

export interface CreateExerciseInput extends DetailedInput {
  name: string;
  /** Derived from `muscles` when those are given. */
  muscleGroups?: string[];
  /** Primary groups among muscleGroups (ADR 017); missing = the first group. */
  primaryMuscleGroups?: string[];
  description?: string | null;
  /** Admin only: creates a built-in exercise (creator null). */
  isGlobal?: boolean;
}

export function createExercise(ctx: Ctx, input: CreateExerciseInput): ExerciseRow {
  const detailed = input.muscles !== undefined ? detailedMuscles(input.muscles, input.primaryMuscles) : null;
  const muscleGroups = detailed?.muscleGroups ?? input.muscleGroups ?? [];
  validateExercise({ ...input, muscleGroups }, "create");
  const isAdmin = getProfile(ctx.db)?.isAdmin ?? false;
  if (input.isGlobal && !isAdmin) throw new ValidationError("Brak uprawnień do tworzenia globalnych ćwiczeń");
  return act(ctx, (tx, at) => {
    const id = ctx.newId();
    const row: ExerciseRow = {
      id,
      name: input.name.trim(),
      muscleGroups,
      primaryMuscleGroups: detailed?.primaryMuscleGroups ?? resolvePrimary(muscleGroups, input.primaryMuscleGroups),
      // Legacy-only input: the server sends the detailed fields back (ADR 029); until then exerciseMuscles() derives them.
      muscles: detailed?.muscles ?? [],
      primaryMuscles: detailed?.primaryMuscles ?? [],
      equipment: input.equipment ?? null,
      familyId: null,
      compound: input.compound ?? null,
      timed: false,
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
      ...(detailed && { muscles: row.muscles, primaryMuscles: row.primaryMuscles }),
      ...(input.equipment !== undefined && { equipment: input.equipment }),
      ...(input.compound !== undefined && { compound: input.compound }),
      ...(row.description && { description: row.description }),
      ...(input.isGlobal && { isGlobal: true }),
    });
    return row;
  });
}

export interface UpdateExerciseInput extends DetailedInput {
  name?: string;
  muscleGroups?: string[];
  primaryMuscleGroups?: string[];
  description?: string | null;
}

export function updateExercise(ctx: Ctx, id: string, patch: UpdateExerciseInput): ExerciseRow {
  validateExercise(patch, "update");
  if (patch.muscles !== undefined) validateExercise({ muscleGroups: toLegacy(patch.muscles) }, "update");
  return act(ctx, (tx, at) => {
    const current = getExercise(tx, id);
    if (!current) throw new NotFoundLocalError("Nie znaleziono ćwiczenia");
    const isAdmin = getProfile(tx)?.isAdmin ?? false;
    if (!isAdmin && current.creatorUserId !== ctx.userId) {
      throw new ValidationError("Możesz edytować tylko własne ćwiczenia");
    }
    // Legacy groups only: drop the stale detailed muscles until the server sends the derived ones (ADR 029).
    const legacy = {
      ...(patch.muscleGroups !== undefined && { muscleGroups: patch.muscleGroups, muscles: [], primaryMuscles: [] }),
      ...((patch.muscleGroups !== undefined || patch.primaryMuscleGroups !== undefined) && {
        primaryMuscleGroups: resolvePrimary(patch.muscleGroups ?? current.muscleGroups, patch.primaryMuscleGroups, current.primaryMuscleGroups),
      }),
    };
    const detailed = patch.muscles !== undefined ? detailedMuscles(patch.muscles, patch.primaryMuscles, current.primaryMuscles) : null;
    const set = {
      ...(patch.name !== undefined && { name: patch.name.trim() }),
      ...(detailed ?? legacy),
      ...(patch.description !== undefined && { description: patch.description || null }),
      ...(patch.equipment !== undefined && { equipment: patch.equipment }),
      ...(patch.compound !== undefined && { compound: patch.compound }),
      updatedAt: at,
    };
    tx.update(exercises).set(set).where(eq(exercises.id, id)).run();
    const { updatedAt: _u, ...fields } = set;
    const wire: Record<string, unknown> = { id, ...fields };
    // Cleared detailed fields stay local: the server derives them from the legacy groups.
    if (!detailed) {
      delete wire.muscles;
      delete wire.primaryMuscles;
    }
    emit(ctx, tx, at, "exercise.update", "exercise", id, wire);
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
