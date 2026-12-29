import { useSyncExternalStore } from "react";
import { signalEnd } from "@/utils/endSignal";
import { loadDeviceValue, loadRestSound, saveDeviceValue } from "@/utils/progressionStore";
import { primeRestSound } from "@/utils/restSound";
import { restPhase } from "@/utils/restTimer";
import { parseStoredSetCount, SET_COUNT_STORAGE_KEY, SET_GOAL_STORAGE_KEY, type SetCount } from "@/utils/setCount";
import { dismissRest, dismissRestOffer } from "./restTimerStore";

// The set being counted (#591, ADR 128), one at a time. It keeps the moment it started, on the device, so the background, a
// reload and another screen do not stop it; built like the timer set by hand (customTimerStore), which runs beside it.
let state: SetCount | null = null;
let alarm: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

/** Signals when the goal is reached and the counter goes on. Long after it (the phone was locked) it stays silent. */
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

/** After the app was closed or reloaded: the counter it had. A goal reached meanwhile is only shown. */
export function restoreSetCount(): void {
  if (state) return;
  state = parseStoredSetCount(loadDeviceValue(SET_COUNT_STORAGE_KEY));
  if (!state) return;
  if (state.startedAt + state.goal * 1000 > Date.now()) ring();
  listeners.forEach((l) => l());
}

/** Counts from 0:00, in place of a set counted before; the rest is over. Call it from the tap, so iOS Safari allows the beep later. */
export function startSetCount(count: Omit<SetCount, "startedAt">): void {
  if (loadRestSound()) primeRestSound();
  dismissRest();
  dismissRestOffer(); // its card would cover the counter
  set({ ...count, startedAt: Date.now() });
}

export function endSetCount(): void {
  if (state) set(null);
}

/** Keeps the counter with its workout: a workout started offline gets a new id, one that is over (`null`) ends it. */
export function moveSetCount(workoutId: string | null): void {
  if (!state || state.workoutId === workoutId) return;
  if (workoutId === null) return set(null);
  state = { ...state, workoutId };
  saveDeviceValue(SET_COUNT_STORAGE_KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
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
