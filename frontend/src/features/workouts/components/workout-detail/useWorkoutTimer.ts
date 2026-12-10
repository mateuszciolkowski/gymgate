import { useEffect, useRef, useState } from "react";
import type { Workout } from "@/types";
import { computeWorkoutElapsed } from "@/utils/workoutTimer";

/** Seconds elapsed since the workout was created; ticks every second while the workout is a draft. */
export function useWorkoutTimer(workout: Workout | null | undefined): number {
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const workoutRef = useRef(workout);
  workoutRef.current = workout;

  // Live timer for active (DRAFT) workouts
  useEffect(() => {
    if (!workout || workout.status === "COMPLETED") {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    setElapsed(computeWorkoutElapsed(workout).elapsed);
    timerRef.current = setInterval(() => {
      if (workoutRef.current) {
        setElapsed(computeWorkoutElapsed(workoutRef.current).elapsed);
      }
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [workout?.status, workout?.createdAt]);

  return elapsed;
}
