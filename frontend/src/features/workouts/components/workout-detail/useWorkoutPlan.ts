import { useMemo } from "react";
import { nextFromPlan as nextFromPlanItems, remainingFromPlan } from "@/utils/planChecklist";
import type { Workout, WorkoutPlan } from "@/types";

/** The plan a workout was started from, the next plan exercise still to add, and the added/skipped progress. */
export function useWorkoutPlan(workout: Workout | null | undefined, plans: WorkoutPlan[]) {
  const activePlan = useMemo(
    () => (workout?.workoutPlanId ? plans.find((p) => p.id === workout.workoutPlanId) : undefined),
    [workout?.workoutPlanId, plans],
  );

  const nextFromPlan = useMemo(
    () =>
      activePlan && workout
        ? nextFromPlanItems(activePlan, workout.items.map((i) => i.exerciseId), workout.skippedPlanExerciseIds ?? [])
        : null,
    [activePlan, workout],
  );

  const planProgress = useMemo(() => {
    if (!activePlan || !workout) return null;
    const total = activePlan.items.length;
    const remaining = remainingFromPlan(activePlan, workout.items.map((i) => i.exerciseId), workout.skippedPlanExerciseIds ?? []);
    return { done: total - remaining, total };
  }, [activePlan, workout]);

  return { activePlan, nextFromPlan, planProgress };
}
