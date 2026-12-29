import { useCallback, useEffect, useSyncExternalStore } from "react";
import { getWorkout } from "@/db/repositories";
import type { Db } from "@/db/types";
import { parseStoredTimer, restPhase, TIMER_STORAGE_KEY, type WorkoutCountdown } from "@/domain/restTimer";
import { loadDeviceValue, saveDeviceValue } from "@/features/settings/progressionStore";
import { useDbQuery } from "@/providers";
import { signalEnd } from "@/ui/haptics";

// The timer started by hand (#607, ADR 127, PWA customTimerStore), one at a time, apart from the sets and the rest. The end
// signal is given here and not by the chip, so it is felt on another screen too; the end time is on the device, so a closed
// app does not lose it.
let state: WorkoutCountdown | null = null;
let alarm: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

/** Signals at the end. Long after it (the app was in the background) it stays silent: the chip says "Koniec czasu". */
function ring(): void {
  if (!state) return;
  const left = state.endAt - Date.now();
  if (left > 0) alarm = setTimeout(ring, left);
  else if (restPhase(state.endAt, Date.now()) === "done") signalEnd();
}

function set(next: WorkoutCountdown | null): void {
  state = next;
  saveDeviceValue(TIMER_STORAGE_KEY, next ? JSON.stringify(next) : "");
  clearTimeout(alarm);
  ring();
  listeners.forEach((l) => l());
}

/** After the app was closed: the timer it had. One that ended meanwhile is only shown. */
export function restoreCustomTimer(): void {
  if (state) return;
  state = parseStoredTimer(loadDeviceValue(TIMER_STORAGE_KEY));
  if (!state) return;
  if (state.endAt > Date.now()) ring();
  listeners.forEach((l) => l());
}

/** Starts the timer in place of the one that runs. */
export function startCustomTimer(workoutId: string, seconds: number): void {
  set({ workoutId, endAt: Date.now() + seconds * 1000 });
}

export function stopCustomTimer(): void {
  if (state) set(null);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useCustomTimer = (): WorkoutCountdown | null => useSyncExternalStore(subscribe, () => state);

/**
 * Ends the timer with its workout, however that one ends: finished here, in the dialog about an old workout or on another
 * device, or deleted. Mounted once in the signed-in app.
 */
export function useTimerOfWorkout(): void {
  useEffect(restoreCustomTimer, []);
  const timer = useCustomTimer();
  const workoutId = timer?.workoutId;
  const over = useDbQuery(
    useCallback((db: Db) => {
      const workout = workoutId ? getWorkout(db, workoutId) : null;
      return !workout || workout.status === "COMPLETED";
    }, [workoutId]),
  );
  useEffect(() => {
    if (timer && over) stopCustomTimer();
  }, [timer, over]);
}
