import { useReducer } from "react";
import { firstSteps, type FirstStepId } from "@/domain/firstSteps";
import type { Workout } from "@/domain/types";
import { loadSkippedSteps, saveSkippedSteps } from "@/features/settings/progressionStore";

/** The tutorial's steps for this account on this device (ADR 100); null = nothing to show. */
export function useFirstSteps(userId: string, hasPlan: boolean, workouts: readonly Workout[]) {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const skipped = loadSkippedSteps(userId);
  return {
    steps: firstSteps(hasPlan, workouts, skipped),
    skip: (ids: readonly FirstStepId[]) => {
      saveSkippedSteps(userId, [...skipped, ...ids]);
      refresh();
    },
  };
}
