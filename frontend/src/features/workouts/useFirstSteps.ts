import { useReducer } from "react";
import type { Workout } from "@/types";
import { firstSteps, type FirstStepId } from "@/utils/firstSteps";
import { loadSkippedSteps, saveSkippedSteps } from "@/utils/progressionStore";

/** The tutorial's steps for this account on this device (ADR 100); null = nothing to show. */
export function useFirstSteps(userId: string | undefined, hasPlan: boolean, workouts: readonly Workout[]) {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const skipped = userId ? loadSkippedSteps(userId) : [];
  return {
    steps: userId ? firstSteps(hasPlan, workouts, skipped) : null,
    skip: (ids: readonly FirstStepId[]) => {
      if (!userId) return;
      saveSkippedSteps(userId, [...skipped, ...ids]);
      refresh();
    },
  };
}
