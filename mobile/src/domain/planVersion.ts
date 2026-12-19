import type { PlanVersionWorkout, WorkoutPlanVersion } from "./types";

/** Plan versions (ADR 046). `workoutPlanVersionOf` and `planVersionLabel` are identical in frontend/src/features/plans/planVersion.ts; fixture shared/parity/planWorkoutVersion.json. */

/** "Wersja N" for a plan card; null on the first version. */
export function planVersionLabel(currentVersion: number | undefined): string | null {
  return currentVersion && currentVersion > 1 ? `Wersja ${currentVersion}` : null;
}

/**
 * Plan version a workout belongs to. A stored number wins. A workout from before versions (null) belongs to the
 * newest version created at or before its date; earlier than all of them (or no version rows) it belongs to the oldest
 * one, version 1 when there are none.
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

export interface PlanVersionView extends WorkoutPlanVersion {
  isCurrent: boolean;
  workouts: PlanVersionWorkout[];
}

/**
 * What "Historia" lists: the server's versions (the cached copy offline), the phone's own plan standing in for a current
 * version the server has not heard of yet (created offline), and the phone's completed workouts of the plan under the
 * version each belongs to. Newest version first, workouts newest first.
 */
export function planVersionViews(
  serverVersions: readonly WorkoutPlanVersion[],
  plan: { currentVersion?: number; name: string; shortName?: string | null; isPublic: boolean; updatedAt: string; items: { exerciseId: string; orderInPlan: number; exercise: { name: string } }[] },
  workouts: readonly (PlanVersionWorkout & { workoutPlanVersion: number | null })[],
): PlanVersionView[] {
  const current = plan.currentVersion ?? 1;
  const versions: WorkoutPlanVersion[] = [...serverVersions];
  if (!versions.some((v) => v.version === current)) {
    versions.push({
      version: current,
      name: plan.name,
      shortName: plan.shortName ?? null,
      isPublic: plan.isPublic,
      exercises: [...plan.items].sort((a, b) => a.orderInPlan - b.orderInPlan).map((i) => ({ exerciseId: i.exerciseId, name: i.exercise.name })),
      createdAt: plan.updatedAt,
    });
  }
  const dated = versions.map((v) => ({ version: v.version, createdAt: v.createdAt }));
  return [...versions]
    .sort((a, b) => b.version - a.version)
    .map((v) => ({
      ...v,
      isCurrent: v.version === current,
      workouts: workouts
        .filter((w) => workoutPlanVersionOf(w, dated) === v.version)
        .sort((a, b) => Date.parse(b.workoutDate) - Date.parse(a.workoutDate))
        .map(({ id, workoutDate, workoutName, setCount }) => ({ id, workoutDate, workoutName, setCount })),
    }));
}
