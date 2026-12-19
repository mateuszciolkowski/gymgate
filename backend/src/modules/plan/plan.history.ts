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
