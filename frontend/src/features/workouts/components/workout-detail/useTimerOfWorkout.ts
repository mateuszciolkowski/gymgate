import { useEffect } from "react";
import type { Workout } from "@/types";
import { followWorkout, restoreCustomTimer, useCustomTimer } from "./customTimerStore";
import { moveSetCount, restoreSetCount, useSetCount } from "./setCountStore";

/**
 * Keeps the timer (#607) and the counted set (#591) with their workout, however that one ends: finished here, in the dialog
 * about an old workout or on another device, or deleted. Mounted once in the signed-in app. `getWorkout` knows the server id
 * of a workout started offline.
 */
export function useTimerOfWorkout(isLoading: boolean, getWorkout: (id: string) => Workout | undefined): void {
  useEffect(() => {
    restoreCustomTimer();
    restoreSetCount();
  }, []);
  const running = (id: string | undefined) => {
    const workout = id === undefined ? undefined : getWorkout(id);
    return workout && workout.status !== "COMPLETED" ? workout : null;
  };
  const timer = useCustomTimer();
  const timerWorkoutId = running(timer?.workoutId)?.id ?? null;
  useEffect(() => {
    if (timer && !isLoading) followWorkout(timerWorkoutId);
  }, [timer, isLoading, timerWorkoutId]);

  const count = useSetCount();
  const counted = running(count?.workoutId);
  // An exercise deleted or swapped takes its counter with it.
  const countWorkoutId = counted?.items.some((i) => i.exerciseId === count?.exerciseId) ? counted.id : null;
  useEffect(() => {
    if (count && !isLoading) moveSetCount(countWorkoutId);
  }, [count, isLoading, countWorkoutId]);
}
