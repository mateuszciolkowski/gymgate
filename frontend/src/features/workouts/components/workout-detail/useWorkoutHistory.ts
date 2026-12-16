import { useMemo } from "react";
import type { Workout } from "@/types";
import { computePreviousSets } from "@/utils/previousSets";
import { exerciseHistory } from "@/utils/progression";

/** Earlier sessions of this workout's exercises: last sets, same-numbered previous sets and, while in progress, the progression history. */
export function useWorkoutHistory(workouts: Workout[], workoutId: string, workout: Workout | null | undefined) {
  const { latestSetsByExerciseId, previousSetsByExerciseId } = useMemo(
    () => computePreviousSets(workouts, workoutId),
    [workouts, workoutId],
  );
  const draftDate = workout?.status === "DRAFT" ? workout.workoutDate : null;
  const historyByExerciseId = useMemo(
    () => (draftDate ? exerciseHistory(workouts, { id: workoutId, workoutDate: draftDate }) : null),
    [workouts, workoutId, draftDate],
  );
  return { latestSetsByExerciseId, previousSetsByExerciseId, historyByExerciseId };
}
