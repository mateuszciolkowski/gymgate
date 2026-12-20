import { useSyncExternalStore } from "react";
import { adjustRestEnd } from "@/utils/restTimer";
import { primeRestSound } from "@/utils/restSound";
import { loadRestEnabled, loadRestSeconds, loadRestSound } from "@/utils/progressionStore";

// The running rest (#339): which workout and when it ends. An end time, not a tick count, so it survives a tab in the background.
// Short-lived UI state of the open workout screen, so a tiny store of its own like the toast, not DataContext.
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
  if (!loadRestEnabled()) return;
  if (loadRestSound()) primeRestSound(); // inside the tap that saved the set, so iOS Safari allows the beep later
  set({ workoutId, endAt: now + loadRestSeconds() * 1000 });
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
