import { useEffect } from "react";
import type { Workout } from "@/types";
import { followWorkout, restoreCustomTimer, useCustomTimer } from "./customTimerStore";

/**
 * Keeps the timer (#607) with its workout, however that one ends: finished here, in the dialog about an old workout or on
 * another device, or deleted. Mounted once in the signed-in app. `getWorkout` knows the server id of a workout started offline.
 */
export function useTimerOfWorkout(isLoading: boolean, getWorkout: (id: string) => Workout | undefined): void {
  useEffect(restoreCustomTimer, []);
  const timer = useCustomTimer();
  const workout = timer ? getWorkout(timer.workoutId) : undefined;
  const runningId = workout && workout.status !== "COMPLETED" ? workout.id : null;
  useEffect(() => {
    if (timer && !isLoading) followWorkout(runningId);
  }, [timer, isLoading, runningId]);
}
