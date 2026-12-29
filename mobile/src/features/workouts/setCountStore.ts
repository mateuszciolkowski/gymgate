import { useCallback, useEffect, useSyncExternalStore } from "react";
import { getWorkout } from "@/db/repositories";
import type { Db } from "@/db/types";
import { restPhase } from "@/domain/restTimer";
import { parseStoredSetCount, SET_COUNT_STORAGE_KEY, SET_GOAL_STORAGE_KEY, type SetCount } from "@/domain/setCount";
import { loadDeviceValue, saveDeviceValue } from "@/features/settings/progressionStore";
import { useDbQuery } from "@/providers";
import { signalEnd } from "@/ui/haptics";
import { dismissRest, dismissRestOffer } from "./restTimerStore";

// The set being counted (#591, ADR 128, PWA setCountStore), one at a time. It keeps the moment it started, on the device, so
// the background, a closed app and another screen do not stop it; the timer set by hand (customTimerStore) runs beside it.
let state: SetCount | null = null;
let alarm: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

/** Signals when the goal is reached and the counter goes on. Long after it (the app was in the background) it stays silent. */
function ring(): void {
  if (!state) return;
  const goalAt = state.startedAt + state.goal * 1000;
  const left = goalAt - Date.now();
  if (left > 0) alarm = setTimeout(ring, left);
  else if (restPhase(goalAt, Date.now()) === "done") signalEnd();
}

function set(next: SetCount | null): void {
  state = next;
  saveDeviceValue(SET_COUNT_STORAGE_KEY, next ? JSON.stringify(next) : "");
  clearTimeout(alarm);
  ring();
  listeners.forEach((l) => l());
}

/** After the app was closed: the counter it had. A goal reached meanwhile is only shown. */
export function restoreSetCount(): void {
  if (state) return;
  state = parseStoredSetCount(loadDeviceValue(SET_COUNT_STORAGE_KEY));
  if (!state) return;
  if (state.startedAt + state.goal * 1000 > Date.now()) ring();
  listeners.forEach((l) => l());
}

/** Counts from 0:00, in place of a set counted before; the rest is over. */
export function startSetCount(count: Omit<SetCount, "startedAt">): void {
  dismissRest();
  dismissRestOffer(); // its card would cover the counter
  set({ ...count, startedAt: Date.now() });
}

export function endSetCount(): void {
  if (state) set(null);
}

/** The target set for an exercise before "Start", kept on the device so a reload or another screen does not lose it. */
export const loadSetGoal = (workoutId: string, exerciseId: string): number | null => {
  const kept = parseStoredSetCount(loadDeviceValue(SET_GOAL_STORAGE_KEY));
  return kept?.workoutId === workoutId && kept.exerciseId === exerciseId ? kept.goal : null;
};
export const saveSetGoal = (workoutId: string, exerciseId: string, goal: number | null): void =>
  saveDeviceValue(SET_GOAL_STORAGE_KEY, goal === null ? "" : JSON.stringify({ workoutId, exerciseId, goal, startedAt: 0 }));

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** The exercise being counted in this workout, null when none; also outside React (which exercise opens first). */
export const countedExerciseId = (workoutId: string): string | null => (state?.workoutId === workoutId ? state.exerciseId : null);

export const useSetCount = (): SetCount | null => useSyncExternalStore(subscribe, () => state);

/** Ends the counter with its workout, however that one ends, and with an exercise deleted or swapped. Mounted once in the signed-in app. */
export function useSetCountOfWorkout(): void {
  useEffect(restoreSetCount, []);
  const count = useSetCount();
  const { workoutId, exerciseId } = count ?? {};
  const over = useDbQuery(
    useCallback((db: Db) => {
      const workout = workoutId ? getWorkout(db, workoutId) : null;
      return workout?.status !== "DRAFT" || !workout.items.some((i) => i.exerciseId === exerciseId);
    }, [workoutId, exerciseId]),
  );
  useEffect(() => {
    if (count && over) endSetCount();
  }, [count, over]);
}
