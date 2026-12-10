/**
 * Weekly workout streak (issue #153). Mirrors `frontend/src/utils/weeklyStreak.ts`; both run the same cases from
 * `shared/parity/weeklyStreak.json`.
 *
 * TODO(OQ-2): interim rule - a week is ISO Monday-Sunday in the device's local time zone; it counts when it has
 * at least one COMPLETED workout (by `workoutDate`). The streak is the number of consecutive counted weeks
 * ending with the current week if it counts, otherwise with last week (the current week is still in progress).
 */

export interface StreakWorkout {
  status: string;
  workoutDate: string;
}

export interface WeeklyStreak {
  /** Consecutive counted weeks (0 when neither this week nor last week counts). */
  streak: number;
  /** The current week already has a completed workout. */
  currentWeekDone: boolean;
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
 * and the device's local zone is used.
 */
export function weeklyStreak(workouts: StreakWorkout[], now: Date, timeZone?: string): WeeklyStreak {
  const current = weekIndex(localDayNumber(now, timeZone));
  const weeks = new Set<number>();
  for (const w of workouts) {
    if (w.status !== "COMPLETED") continue;
    const date = new Date(w.workoutDate);
    if (Number.isNaN(date.getTime())) continue;
    const week = weekIndex(localDayNumber(date, timeZone));
    if (week <= current) weeks.add(week);
  }
  const currentWeekDone = weeks.has(current);
  let streak = 0;
  for (let week = currentWeekDone ? current : current - 1; weeks.has(week); week -= 1) streak += 1;
  return { streak, currentWeekDone };
}
