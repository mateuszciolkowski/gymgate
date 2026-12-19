/** Plan versions (ADR 046). Identical in mobile/src/domain/planVersion.ts; fixture shared/parity/planWorkoutVersion.json. */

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
