import { useSyncExternalStore } from "react";
import { adjustRestEnd } from "@/domain/restTimer";
import { loadRestEnabled, loadRestSeconds } from "@/features/settings/progressionStore";

// The running rest (#339): which workout and when it ends. An end time, not a tick count, so it survives the app in the background.
// Short-lived UI state of the open workout screen, a tiny store like the toast (PWA restTimerStore).
export interface RestTimerState {
  workoutId: string;
  endAt: number;
}

let state: RestTimerState | null = null;
const listeners = new Set<() => void>();
const set = (next: RestTimerState | null) => {
  state = next;
  listeners.forEach((l) => l());
};

/** After a saved set: starts (or restarts) the countdown with the default length, unless the timer is off in the settings. */
export function startRest(workoutId: string, now: number = Date.now()): void {
  if (loadRestEnabled()) set({ workoutId, endAt: now + loadRestSeconds() * 1000 });
}

export function dismissRest(): void {
  if (state) set(null);
}

export function adjustRest(deltaSeconds: number, now: number = Date.now()): void {
  if (state) set({ ...state, endAt: adjustRestEnd(state.endAt, now, deltaSeconds) });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useRestTimer = (): RestTimerState | null => useSyncExternalStore(subscribe, () => state);
