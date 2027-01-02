/**
 * Workout day rules (issue #189). Mirrors `frontend/src/utils/workoutDates.ts`; both run the same cases from
 * `shared/parity/workoutDates.json`. A "day" is a `Date` whose local calendar fields (year, month, date) are the
 * chosen day; the time of day on it is ignored. `timeZone` is an IANA name for tests; production leaves it out and
 * the device's local zone is used. Never derive a day from `toISOString()`: that is the UTC date, which is
 * yesterday for the first hours after midnight in Poland.
 */
import { dayTitle } from "./planDays";

interface Parts {
  y: number;
  m: number; // 1-12
  d: number;
  h: number;
  min: number;
}

const pad = (n: number) => String(n).padStart(2, "0");

function partsOf(date: Date, timeZone?: string): Parts {
  if (!timeZone) return { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate(), h: date.getHours(), min: date.getMinutes() };
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" });
  const found = fmt.formatToParts(date);
  const get = (type: string) => Number(found.find((p) => p.type === type)?.value);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), min: get("minute") };
}

/** The instant whose wall-clock time in `timeZone` is `p`. */
function instantOf(p: Parts, timeZone?: string): Date {
  if (!timeZone) return new Date(p.y, p.m - 1, p.d, p.h, p.min);
  const wall = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min);
  const offsetAt = (t: number) => {
    const q = partsOf(new Date(t), timeZone);
    return Date.UTC(q.y, q.m - 1, q.d, q.h, q.min) - Math.floor(t / 60_000) * 60_000;
  };
  const guess = wall - offsetAt(wall);
  return new Date(wall - offsetAt(guess));
}

const dayParts = (day: Date) => ({ y: day.getFullYear(), m: day.getMonth() + 1, d: day.getDate() });

/** "YYYY-MM-DD" of an instant in the local zone (the value of `<input type="date">`). */
export function localDayString(instant: Date, timeZone?: string): string {
  const p = partsOf(instant, timeZone);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

/** A day (local calendar fields) from "YYYY-MM-DD". */
export function parseDay(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** A finished workout has today's local date, whatever plan it was: nothing more is offered today (#526, ADR 098). */
export function trainedToday(workouts: readonly { status: string; workoutDate: string }[], now: Date = new Date(), timeZone?: string): boolean {
  const today = localDayString(now, timeZone);
  return workouts.some((w) => w.status === "COMPLETED" && localDayString(new Date(w.workoutDate), timeZone) === today);
}

/**
 * Workouts that can be today's training (ADR 130): one of another plan does not take the place of the active plan's day.
 * Without an active plan every workout is.
 */
export const mainWorkouts = <W extends { workoutPlanId?: string | null }>(workouts: readonly W[], activeDays: readonly { id: string }[]): W[] =>
  workouts.filter((w) => activeDays.length === 0 || !w.workoutPlanId || activeDays.some((d) => d.id === w.workoutPlanId));

/** The chosen day at the current hour and minute of `now`, as an ISO instant (new workout). */
export function workoutDateIso(day: Date, now: Date = new Date(), timeZone?: string): string {
  const t = partsOf(now, timeZone);
  return instantOf({ ...dayParts(day), h: t.h, min: t.min }, timeZone).toISOString();
}

/** Keeps the stored instant when the day did not change; a new day keeps the original local time of day. */
export function movedWorkoutDate(originalIso: string, day: Date, timeZone?: string): string {
  const original = partsOf(new Date(originalIso), timeZone);
  const next = dayParts(day);
  if (original.y === next.y && original.m === next.m && original.d === next.d) return originalIso;
  return instantOf({ ...next, h: original.h, min: original.min }, timeZone).toISOString();
}

/** A corrected start of a finished workout: the chosen day at "HH:MM", exactly as the form shows it, never after `now`. */
export function startOn(day: Date, time: string, now: Date = new Date(), timeZone?: string): string {
  const [h, min] = time.split(":").map(Number);
  const start = instantOf({ ...dayParts(day), h, min }, timeZone);
  return (start > now ? now : start).toISOString();
}

/** Name of a workout started from a plan (or empty): a typed name wins, else the day's name, or the plan's when it has no days (ADR 178). */
export const nextWorkoutName = (current: string, plan: Parameters<typeof dayTitle>[0] | null | undefined): string => current.trim() || (plan ? dayTitle(plan) : "");

/** Plans in the new-workout sheet: favourites, and the rest under "Pozostałe plany" (fixture `startPlans.json`). Only own plans: a built-in one is a template the user copies first (ADR 058). */
export function startPlans<P extends { creatorUserId: string | null; isFavorite?: boolean }>(plans: readonly P[], userId: string | undefined) {
  // Only own plans, also among favourites: other users' plans never show (#403), built-in ones are templates (#402).
  const usable = plans.filter((p) => p.creatorUserId === userId);
  return { favorites: usable.filter((p) => p.isFavorite), others: usable.filter((p) => !p.isFavorite) };
}
