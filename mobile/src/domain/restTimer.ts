// Identical in the PWA (frontend/src/utils/restTimer.ts); fixture shared/parity/restTimer.json.

export const REST_TIMER_STORAGE_KEY = "gymgate-rest-timer";
/** Vibration at the end of the rest, the timer and a timed set (#639): only for someone who switched it on; read like the timer's own switch. */
export const REST_VIBRATION_STORAGE_KEY = "gymgate-rest-vibration";
export const REST_SECONDS_STORAGE_KEY = "gymgate-rest-seconds";
export const REST_DURATIONS = [60, 90, 120, 180] as const;
export const DEFAULT_REST_SECONDS = 90;
/** How long after the end the timer still counts as just finished; later (the app was in the background) it is gone silently. */
export const REST_GRACE_MS = 10_000;
/** Upper limit of the countdown when adding time. */
export const MAX_REST_SECONDS = 3600;
export const REST_ADJUST_SECONDS = 15;

/** Rest length stored on the device: 60, 90, 120 or 180 s, otherwise 90 (#339). */
export function parseRestSeconds(raw: string | null): number {
  const n = Number(raw);
  return raw !== null && (REST_DURATIONS as readonly number[]).includes(n) ? n : DEFAULT_REST_SECONDS;
}

/** The timer is off unless the device says "1" (#339, the owner wants it opt-in). */
export const parseRestEnabled = (raw: string | null): boolean => raw === "1";

/** Set once the offer to turn the timer on was shown on this device, whatever the user did with it. */
export const REST_OFFERED_STORAGE_KEY = "gymgate-rest-offered";

/** Offer the timer (ADR 076): once per device, and never to someone who already switched it on or off. */
export const shouldOfferRest = (stored: string | null, offered: boolean): boolean => stored === null && !offered;

/** Whole seconds left until `endAt` (a started second counts), never below 0. Computed from the end time, so it survives the background. */
export const restRemaining = (endAt: number, now: number): number => Math.max(0, Math.ceil((endAt - now) / 1000));

/** "running" until the end, "done" up to the grace after it, then "expired" (nothing to show or vibrate for). */
export function restPhase(endAt: number, now: number): "running" | "done" | "expired" {
  if (now < endAt) return "running";
  return now - endAt <= REST_GRACE_MS ? "done" : "expired";
}

/** m:ss, e.g. 90 → "1:30". */
export function formatRest(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** New end time after adding `deltaSeconds` (negative subtracts): not before `now`, not further than an hour from it. */
export const adjustRestEnd = (endAt: number, now: number, deltaSeconds: number): number =>
  Math.min(now + MAX_REST_SECONDS * 1000, Math.max(now, endAt + deltaSeconds * 1000));

// The timer the user starts by hand (#607, ADR 127): same end-time rules, its own state.
export const TIMER_STORAGE_KEY = "gymgate-workout-timer";
export const TIMER_PRESET_MINUTES = [1, 2, 3, 4] as const;

/** Which workout the timer belongs to and when it ends. */
export interface WorkoutCountdown {
  workoutId: string;
  endAt: number;
}

/** "Własny czas" in seconds, an empty field counts as 0; null outside 1 s to 60 min or when it is not a whole number. */
export function parseTimerInput(minutes: string, seconds: string): number | null {
  const [m, s] = [minutes, seconds].map((t) => (/^\d*$/.test(t.trim()) ? Number(t) : NaN)) as [number, number];
  const total = m * 60 + s;
  return total >= 1 && total <= MAX_REST_SECONDS ? total : null;
}

/** The timer kept on the device, so closing the app does not lose it; null when there is none. */
export function parseStoredTimer(raw: string | null): WorkoutCountdown | null {
  try {
    const t = JSON.parse(raw || "null") as Partial<WorkoutCountdown> | null;
    return typeof t?.workoutId === "string" && typeof t.endAt === "number" ? { workoutId: t.workoutId, endAt: t.endAt } : null;
  } catch {
    return null;
  }
}
