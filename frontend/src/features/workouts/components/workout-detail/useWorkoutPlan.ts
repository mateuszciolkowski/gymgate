import { useMemo } from "react";
import { nextFromPlan as nextFromPlanItems, remainingFromPlan } from "@/utils/planChecklist";
import { planForWorkout } from "@/utils/workoutPlanSnapshot";
import type { Exercise, Workout, WorkoutPlan } from "@/types";

export type SwapOption = { id: string; name: string };

/** Other choices of the plan slot holding `exerciseId` (#295): the plan exercise and its alternatives, minus `exerciseId`. Empty when the slot has no alternatives. */
export function planSwapIds(plan: Pick<WorkoutPlan, "items"> | null | undefined, exerciseId: string): string[] {
  const items = plan?.items ?? [];
  const slot = items.find((i) => i.exerciseId === exerciseId) ?? items.find((i) => i.alternativeExerciseIds?.includes(exerciseId));
  if (!slot?.alternativeExerciseIds?.length) return [];
  return [slot.exerciseId, ...slot.alternativeExerciseIds].filter((id) => id !== exerciseId);
}

/** The plan a workout was started from, the next plan exercise still to add, and the added/skipped progress. */
export function useWorkoutPlan(workout: Workout | null | undefined, plans: WorkoutPlan[], exercises: Exercise[]) {
  const activePlan = useMemo(
    () => (workout ? planForWorkout(workout, plans) : undefined),
    // The saved day changes only with the workout or, on the user's own edit, together with `plans`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [workout?.id, workout?.status, workout?.workoutPlanId, plans],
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

  // Per exercise of the workout: the exercises it can be swapped to. Unknown (deleted) ids and exercises already in the workout are left out.
  const swapOptionsByExerciseId = useMemo(() => {
    const map = new Map<string, SwapOption[]>();
    if (!activePlan || !workout) return map;
    const inWorkout = new Set(workout.items.map((i) => i.exerciseId));
    for (const exerciseId of inWorkout) {
      const options = planSwapIds(activePlan, exerciseId).flatMap((id) => {
        const ex = exercises.find((e) => e.id === id);
        return ex && !inWorkout.has(id) ? [{ id, name: ex.name }] : [];
      });
      if (options.length > 0) map.set(exerciseId, options);
    }
    return map;
  }, [activePlan, workout, exercises]);

  return { activePlan, nextFromPlan, planProgress, swapOptionsByExerciseId };
}
