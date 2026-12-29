/**
 * The counter of a timed set (#591, ADR 128) and the field its time is typed into. Same module in the PWA
 * (`frontend/src/utils/setCount.ts`); fixture `shared/parity/setCount.json`.
 */
import { formatRest } from "./restTimer";

export const SET_COUNT_STORAGE_KEY = "gymgate-set-count";
/** The target being set before "Start", kept like the counter. */
export const SET_GOAL_STORAGE_KEY = "gymgate-set-goal";
/** The counter stops here, so one that was forgotten does not grow for ever. */
export const MAX_SET_SECONDS = 3600;
/** The target of someone with no earlier time. */
export const FIRST_GOAL_SECONDS = 30;
export const MIN_GOAL_SECONDS = 5;
/** Where the target stands on the bar; the rest of the bar is for what goes beyond it. */
export const GOAL_MARK = 0.8;
export const TIME_STEP = 5;
export const TIME_MESSAGE = "Wpisz czas od 1 sekundy do 60 minut";
export const GOAL_MESSAGE = "Wpisz czas od 5 sekund do 60 minut";

/** The set being counted now: when it started, the target time in seconds and the weight in kg it is saved with. */
export interface SetCount {
  workoutId: string;
  exerciseId: string;
  startedAt: number;
  goal: number;
  weight: number;
}

/** The counter kept on the device, so closing the app does not lose it; null when there is none. */
export function parseStoredSetCount(raw: string | null): SetCount | null {
  try {
    const c = JSON.parse(raw || "null") as Partial<SetCount> | null;
    if (typeof c?.workoutId !== "string" || typeof c.exerciseId !== "string" || typeof c.startedAt !== "number" || typeof c.goal !== "number" || c.goal <= 0) return null;
    return { workoutId: c.workoutId, exerciseId: c.exerciseId, startedAt: c.startedAt, goal: c.goal, weight: typeof c.weight === "number" ? c.weight : 0 };
  } catch {
    return null;
  }
}

/** The target offered first: the last time, else 0:30. */
export const firstGoal = (last: number | null): number => (last === null ? FIRST_GOAL_SECONDS : Math.min(MAX_SET_SECONDS, Math.max(MIN_GOAL_SECONDS, last)));

const elapsed = (count: SetCount, now: number): number => Math.min(MAX_SET_SECONDS, Math.max(0, (now - count.startedAt) / 1000));

/** Whole seconds to save on "Stop"; a tap right after the start is still 1 s. */
export const countedSeconds = (count: SetCount, now: number): number => Math.max(1, Math.floor(elapsed(count, now)));

export interface CountView {
  /** "0:45". */
  time: string;
  /** How much of the bar is full, 0 to 1. */
  fill: number;
  /** "+0:10" from the moment the goal is reached. */
  over: string | null;
}

export function countView(count: SetCount, now: number): CountView {
  const s = elapsed(count, now);
  const { goal } = count;
  return {
    time: formatRest(s),
    fill: Math.min(1, (s / goal) * GOAL_MARK),
    over: s >= goal ? `+${formatRest(Math.floor(s) - goal)}` : null,
  };
}

// The time field holds digits and fills from the right like a microwave: "130" is 1:30, "90" is 90 seconds.

export const timeDigits = (text: string): string => text.replace(/\D/g, "").replace(/^0+/, "").slice(0, 4);

/** "130" → "1:30"; empty stays empty. */
export const timeFieldText = (digits: string): string => (digits === "" ? "" : `${digits.slice(0, -2) || "0"}:${digits.slice(-2).padStart(2, "0")}`);

export const timeFieldSeconds = (digits: string): number => Number(digits.slice(0, -2)) * 60 + Number(digits.slice(-2));

export const secondsToDigits = (seconds: number): string => timeDigits(formatRest(seconds));

/** A key of the number pad; an empty key deletes. With `all` the whole value is selected, so the key replaces it. */
export const pressTimeKey = (digits: string, key: string, all: boolean): string => timeDigits(all ? key : key === "" ? digits.slice(0, -1) : digits + key);

/** − and + under the field; a target does not go under `MIN_GOAL_SECONDS`. */
export const stepTime = (digits: string, delta: number, min = 1): string => secondsToDigits(Math.min(MAX_SET_SECONDS, Math.max(min, timeFieldSeconds(digits) + delta)));

export const timeFieldError = (digits: string): string | null => {
  const s = timeFieldSeconds(digits);
  return s >= 1 && s <= MAX_SET_SECONDS ? null : TIME_MESSAGE;
};

export const goalFieldError = (digits: string): string | null => {
  const s = timeFieldSeconds(digits);
  return s >= MIN_GOAL_SECONDS && s <= MAX_SET_SECONDS ? null : GOAL_MESSAGE;
};
