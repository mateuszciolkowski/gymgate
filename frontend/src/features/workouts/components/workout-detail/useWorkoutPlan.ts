import { useMemo } from "react";
import type { Workout, WorkoutPlan } from "@/types";

/** The plan a workout was started from, the next plan exercise still to add, and the added/skipped progress. */
export function useWorkoutPlan(workout: Workout | null | undefined, plans: WorkoutPlan[]) {
  const activePlan = useMemo(
    () => (workout?.workoutPlanId ? plans.find((p) => p.id === workout.workoutPlanId) : undefined),
    [workout?.workoutPlanId, plans],
  );

  const nextFromPlan = useMemo(() => {
    if (!activePlan || !workout) return null;
    const addedExerciseIds = new Set(workout.items.map((i) => i.exerciseId));
    const skippedExerciseIds = new Set(workout.skippedPlanExerciseIds ?? []);
    const sortedPlanItems = [...activePlan.items].sort((a, b) => a.orderInPlan - b.orderInPlan);
    return (
      sortedPlanItems.find(
        (pi) => !addedExerciseIds.has(pi.exerciseId) && !skippedExerciseIds.has(pi.exerciseId),
      ) ?? null
    );
  }, [activePlan, workout]);

  const planProgress = useMemo(() => {
    if (!activePlan || !workout) return null;
    const addedExerciseIds = new Set(workout.items.map((i) => i.exerciseId));
    const skippedExerciseIds = new Set(workout.skippedPlanExerciseIds ?? []);
    const total = activePlan.items.length;
    const done = activePlan.items.filter(
      (pi) => addedExerciseIds.has(pi.exerciseId) || skippedExerciseIds.has(pi.exerciseId),
    ).length;
    return { done, total };
  }, [activePlan, workout]);

  return { activePlan, nextFromPlan, planProgress };
}
