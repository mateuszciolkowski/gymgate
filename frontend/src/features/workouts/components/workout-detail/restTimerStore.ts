import { useSyncExternalStore } from "react";
import { adjustRestEnd, REST_OFFERED_STORAGE_KEY, REST_TIMER_STORAGE_KEY, shouldOfferRest } from "@/utils/restTimer";
import { primeRestSound } from "@/utils/restSound";
import { loadDeviceFlag, loadDeviceValue, loadRestEnabled, loadRestSeconds, loadRestSound, saveDeviceFlag, saveRestEnabled } from "@/utils/progressionStore";

// The running rest (#339): which workout and when it ends. An end time, not a tick count, so it survives a tab in the background.
// Short-lived UI state of the open workout screen, so a tiny store of its own like the toast, not DataContext.
export interface RestTimerState {
  workoutId: string;
  endAt: number;
  /** The whole rest in ms, for the bar of the time left. */
  total: number;
}

/** The one-time question whether to count the rest (ADR 076): after which set it was asked. */
export interface RestOffer {
  workoutId: string;
  at: number;
}

let offer: RestOffer | null = null;
let state: RestTimerState | null = null;
const listeners = new Set<() => void>();
const set = (next: RestTimerState | null) => {
  state = next;
  listeners.forEach((l) => l());
};

const setOffer = (next: RestOffer | null) => {
  offer = next;
  listeners.forEach((l) => l());
};

/**
 * After a saved set: starts (or restarts) the countdown with the default length. With the timer never switched on or off,
 * the first such set on the device offers it instead, once; the next set takes an unanswered offer away.
 */
export function startRest(workoutId: string, now: number = Date.now()): void {
  if (!loadRestEnabled()) {
    if (offer) setOffer(null);
    else if (shouldOfferRest(loadDeviceValue(REST_TIMER_STORAGE_KEY), loadDeviceFlag(REST_OFFERED_STORAGE_KEY))) {
      saveDeviceFlag(REST_OFFERED_STORAGE_KEY);
      setOffer({ workoutId, at: now });
    }
    return;
  }
  if (loadRestSound()) primeRestSound(); // inside the tap that saved the set, so iOS Safari allows the beep later
  const total = loadRestSeconds() * 1000;
  set({ workoutId, endAt: now + total, total });
}

/** "Włącz": on from now on; the rest runs from the set the question came after. */
export function acceptRestOffer(now: number = Date.now()): void {
  if (!offer) return;
  const { workoutId, at } = offer;
  setOffer(null);
  saveRestEnabled(true);
  startRest(workoutId, at + loadRestSeconds() * 1000 > now ? at : now);
}

export function dismissRestOffer(): void {
  if (offer) setOffer(null);
}

export function dismissRest(): void {
  if (state) set(null);
}

export function adjustRest(deltaSeconds: number, now: number = Date.now()): void {
  if (!state) return;
  const endAt = adjustRestEnd(state.endAt, now, deltaSeconds);
  set({ ...state, endAt, total: Math.max(state.total, endAt - now) });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useRestTimer = (): RestTimerState | null => useSyncExternalStore(subscribe, () => state);

export const useRestOffer = (): RestOffer | null => useSyncExternalStore(subscribe, () => offer);
