// Plan history: pure helpers deciding which WorkoutPlanVersion rows to write.

export interface PlanSnapshotExercise {
  exerciseId: string;
  name: string;
}

export interface PlanSnapshot {
  name: string;
  shortName: string | null;
  isPublic: boolean;
  exercises: PlanSnapshotExercise[];
}

interface PlanWithItems {
  name: string;
  shortName: string | null;
  isPublic: boolean;
  items: { exerciseId: string; orderInPlan: number; exercise: { name: string } }[];
}

/** One state of a version's exercise list (ADR 069): the list as it was from `at` on. */
export interface PlanEdit {
  at: string;
  exercises: PlanSnapshotExercise[];
}

/** Keeps the log short: the newest entries are the ones a user looks at. */
export const MAX_PLAN_EDITS = 50;

const sameExercises = (a: readonly PlanSnapshotExercise[], b: readonly PlanSnapshotExercise[]) =>
  a.length === b.length && a.every((e, i) => e.exerciseId === b[i]!.exerciseId);

/**
 * The edit log of a version after an edit (ADR 069): unchanged when the exercise list (ids, in order) did not change;
 * otherwise the new list is appended, the log first seeded with the list the version had since `startedAt`.
 */
export function appendEdit(
  edits: readonly PlanEdit[] | null,
  before: readonly PlanSnapshotExercise[],
  after: readonly PlanSnapshotExercise[],
  startedAt: Date,
  at: Date,
): PlanEdit[] | null {
  if (sameExercises(before, after)) return edits ? [...edits] : null;
  const log = edits && edits.length > 0 ? [...edits] : [{ at: startedAt.toISOString(), exercises: [...before] }];
  log.push({ at: at.toISOString(), exercises: [...after] });
  return log.slice(-MAX_PLAN_EDITS);
}

export function toSnapshot(plan: PlanWithItems): PlanSnapshot {
  return {
    name: plan.name,
    shortName: plan.shortName,
    isPublic: plan.isPublic,
    exercises: [...plan.items]
      .sort((a, b) => a.orderInPlan - b.orderInPlan)
      .map((i) => ({ exerciseId: i.exerciseId, name: i.exercise.name })),
  };
}

/**
 * Plan version a workout belongs to (ADR 046). A stored number wins. A workout from before
 * versions (null) belongs to the newest version created at or before its date; earlier than
 * every version row (or no rows at all) it belongs to the oldest one, version 1 without rows.
 * Same rule in both clients: shared/parity/planWorkoutVersion.json.
 */
export function workoutPlanVersionOf(
  workout: { workoutPlanVersion: number | null; workoutDate: string },
  versions: { version: number; createdAt: string }[],
): number {
  if (workout.workoutPlanVersion != null) return workout.workoutPlanVersion;
  if (versions.length === 0) return 1;
  const at = Date.parse(workout.workoutDate);
  const sorted = [...versions].sort((a, b) => a.version - b.version);
  let found = sorted[0]!.version;
  for (const v of sorted) if (Date.parse(v.createdAt) <= at) found = v.version;
  return found;
}
