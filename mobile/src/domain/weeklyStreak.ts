/**
 * Weekly workout streak (issue #153). Mirrors `frontend/src/utils/weeklyStreak.ts`; both run the same cases from
 * `shared/parity/weeklyStreak.json`.
 *
 * A week is ISO Monday-Sunday in the device's local time zone; it counts when it has at least `goal` COMPLETED
 * workouts (by `workoutDate`; the goal is set on the device, #222, OQ-2). The streak is the number of consecutive
 * counted weeks ending with the current week if it counts, otherwise with last week (the current week is still in
 * progress).
 */

export interface StreakWorkout {
  status: string;
  workoutDate: string;
}

export interface WeeklyStreak {
  /** Consecutive counted weeks (0 when neither this week nor last week counts). */
  streak: number;
  /** The current week already reached the goal. */
  currentWeekDone: boolean;
  /** COMPLETED workouts in the current week so far. */
  currentWeekCount: number;
}

export const WEEKLY_GOAL_STORAGE_KEY = "gymgate-weekly-goal";
export const MAX_WEEKLY_GOAL = 7;

/** Weekly goal from device storage: a whole number 1-7, otherwise 1 (the rule before #222). */
export function parseWeeklyGoal(raw: string | null): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= MAX_WEEKLY_GOAL ? n : 1;
}

/** Line under the streak tile. */
export function streakHint({ streak, currentWeekDone, currentWeekCount }: WeeklyStreak, goal: number): string {
  if (currentWeekDone) return "Ten tydzień zaliczony";
  if (goal > 1) {
    const progress = `${currentWeekCount} z ${goal} w tym tygodniu`;
    return streak > 0 ? `Utrzymaj serię — ${progress}` : progress;
  }
  return streak > 0 ? "Utrzymaj serię — zrób trening w tym tygodniu" : "Zrób trening, by zacząć serię";
}

const MS_PER_DAY = 86_400_000;

/** Local calendar date of an instant as a day number (days since 1970-01-01 of that calendar date). */
function localDayNumber(date: Date, timeZone?: string): number {
  if (!timeZone) return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY;
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day")) / MS_PER_DAY;
}

/** Monday-based week index of a day number (1970-01-01 was a Thursday). Pure calendar maths, so DST cannot shift it. */
const weekIndex = (dayNumber: number): number => Math.floor((dayNumber + 3) / 7);

/**
 * `now` is passed in (deterministic tests). `timeZone` is an IANA name for tests; production leaves it out
 * and the device's local zone is used. `goal` is the number of workouts a week needs to count.
 */
export function weeklyStreak(workouts: StreakWorkout[], now: Date, timeZone?: string, goal = 1): WeeklyStreak {
  const current = weekIndex(localDayNumber(now, timeZone));
  const perWeek = new Map<number, number>();
  for (const w of workouts) {
    if (w.status !== "COMPLETED") continue;
    const date = new Date(w.workoutDate);
    if (Number.isNaN(date.getTime())) continue;
    const week = weekIndex(localDayNumber(date, timeZone));
    if (week <= current) perWeek.set(week, (perWeek.get(week) ?? 0) + 1);
  }
  const counts = (week: number) => (perWeek.get(week) ?? 0) >= goal;
  const currentWeekDone = counts(current);
  let streak = 0;
  for (let week = currentWeekDone ? current : current - 1; counts(week); week -= 1) streak += 1;
  return { streak, currentWeekDone, currentWeekCount: perWeek.get(current) ?? 0 };
}
