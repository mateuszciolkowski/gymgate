import type { Workout } from "./types";
import type { SetupKey } from "./machineRatio";
import { formatNumber } from "./numberFormat";
import { repSets, timedSets, timeResult, type TimeResult } from "./timedSets";

export interface PreviousSetData {
  setNumber: number;
  weight: string;
  repetitions: number;
}

interface PreviousSetsResult {
  latestSetsByExerciseId: Map<string, string>;
  previousSetsByExerciseId: Map<string, PreviousSetData[]>;
  /** The same for timed sets (ADR 128), from the last workout that has them. */
  previousTimesByExerciseId: Map<string, TimeResult[]>;
}

/**
 * "Last used weight/reps" must reflect what you actually logged, even if you
 * never tapped "Zakończ" on that session — a workout stuck in DRAFT still has
 * real sets in it. Only the current screen's workout is excluded; status is not
 * a filter here (unlike ExerciseUserStats/"Rekord", which stay COMPLETED-only
 * because those are official stats, not a convenience hint).
 * With both setup callbacks only items done on the current machine setup count (#304).
 */
export function computePreviousSets(
  workouts: Workout[],
  excludeWorkoutId: string,
  setupOf?: (workout: Workout, item: Workout["items"][number]) => SetupKey,
  currentSetupOf?: (exerciseId: string) => SetupKey,
): PreviousSetsResult {
  const latestSetsByExerciseId = new Map<string, string>();
  const previousSetsByExerciseId = new Map<string, PreviousSetData[]>();
  const previousTimesByExerciseId = new Map<string, TimeResult[]>();

  // "Ostatnio" is before this workout, also for one added later with an earlier date.
  const current = workouts.find((w) => w.id === excludeWorkoutId);
  const until = current ? new Date(current.workoutDate).getTime() : Infinity;
  const sorted = [...workouts]
    .filter((w) => w.id !== excludeWorkoutId && !(new Date(w.workoutDate).getTime() > until))
    .sort((a, b) => new Date(b.workoutDate).getTime() - new Date(a.workoutDate).getTime());

  sorted.forEach((w) => {
    w.items.forEach((item) => {
      if (setupOf && currentSetupOf && setupOf(w, item) !== currentSetupOf(item.exerciseId)) return;
      const times = timedSets(item.sets);
      if (times.length > 0 && !previousTimesByExerciseId.has(item.exerciseId)) previousTimesByExerciseId.set(item.exerciseId, times.sort((a, b) => a.setNumber - b.setNumber).map(timeResult));
      const counted = repSets(item.sets);
      if (previousSetsByExerciseId.has(item.exerciseId) || counted.length === 0) return;
      const sortedSets = counted
        .sort((a, b) => a.setNumber - b.setNumber)
        .map((set, i) => ({
          setNumber: i + 1,
          weight: set.weight,
          repetitions: set.repetitions,
        }));
      previousSetsByExerciseId.set(item.exerciseId, sortedSets);
      latestSetsByExerciseId.set(
        item.exerciseId,
        sortedSets.map((set) => `${formatNumber(set.weight)} kg × ${set.repetitions}`).join(", "),
      );
    });
  });

  return { latestSetsByExerciseId, previousSetsByExerciseId, previousTimesByExerciseId };
}
