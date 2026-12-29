/**
 * Weekly workout streak (issue #153). Mirrors `frontend/src/utils/weeklyStreak.ts`; both run the same cases from
 * `shared/parity/weeklyStreak.json`.
 *
 * A week is ISO Monday-Sunday in the device's local time zone; it counts when it has at least as many COMPLETED
 * workouts (by `workoutDate`) as the goal of that week (#222, ADR 021). The streak is the number of consecutive
 * counted weeks ending with the current week if it counts, otherwise with last week (the current week is still in
 * progress).
 */

export interface StreakWorkout {
  status: string;
  workoutDate: string;
  /** Left out of the weekly goal by the user (ADR 125). */
  outsideGoal?: boolean;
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

/** A weekly goal and the first week (week index) it applies to. Lists are ordered by week. */
export interface GoalPeriod {
  week: number;
  goal: number;
}

export const GOAL_HISTORY_STORAGE_KEY = "gymgate-weekly-goal-history";

/** Goals over time kept on the device before ADR 022; without a usable list, `goal` applies to every week. */
export function parseGoalHistory(raw: string | null, goal: number): GoalPeriod[] {
  try {
    const list: unknown = JSON.parse(raw ?? "null");
    if (
      Array.isArray(list) &&
      list.length > 0 &&
      list.every((p, i) => Number.isInteger(p?.week) && parseWeeklyGoal(String(p.goal)) === p.goal && (i === 0 || p.week > list[i - 1].week))
    )
      return list.map(({ week, goal }: GoalPeriod) => ({ week, goal }));
  } catch {
    // broken storage: the single goal below
  }
  return [{ week: 0, goal }];
}

/** The goal in force in a week. */
export function goalOfWeek(goals: readonly GoalPeriod[], week: number): number {
  return (goals.filter((p) => p.week <= week).at(-1) ?? goals[0])?.goal ?? 1;
}

/** Sets the goal from the week of `now` on; earlier weeks keep theirs. */
export function changeGoal(goals: readonly GoalPeriod[], goal: number, now: Date, timeZone?: string): GoalPeriod[] {
  const week = weekIndex(localDayNumber(now, timeZone));
  const earlier = goals.filter((p) => p.week < week);
  return earlier.at(-1)?.goal === goal ? earlier : [...earlier, { week, goal }];
}

/** Line under the streak. */
export function streakHint({ streak, currentWeekDone, currentWeekCount }: WeeklyStreak, goal: number): string {
  if (currentWeekDone) return "Ten tydzień zaliczony";
  if (goal > 1) {
    const progress = `${currentWeekCount} z ${goal} w tym tygodniu`;
    return streak > 0 ? `Utrzymaj serię: ${progress}` : progress;
  }
  return streak > 0 ? "Zrób trening w tym tygodniu, żeby utrzymać serię" : "Zrób trening, żeby zacząć serię";
}

const MS_PER_DAY = 86_400_000;

/** Local calendar date of an instant as a day number (days since 1970-01-01 of that calendar date). */
export function localDayNumber(date: Date, timeZone?: string): number {
  if (!timeZone) return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY;
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day")) / MS_PER_DAY;
}

/** Monday-based week index of a day number (1970-01-01 was a Thursday). Pure calendar maths, so DST cannot shift it. */
export const weekIndex = (dayNumber: number): number => Math.floor((dayNumber + 3) / 7);

/** COMPLETED workouts that count towards the goal per week index, without weeks after `current`. */
function countPerWeek(workouts: StreakWorkout[], current: number, timeZone?: string): Map<number, number> {
  const perWeek = new Map<number, number>();
  for (const w of workouts) {
    if (w.status !== "COMPLETED" || w.outsideGoal) continue;
    const date = new Date(w.workoutDate);
    if (Number.isNaN(date.getTime())) continue;
    const week = weekIndex(localDayNumber(date, timeZone));
    if (week <= current) perWeek.set(week, (perWeek.get(week) ?? 0) + 1);
  }
  return perWeek;
}

/**
 * `now` is passed in (deterministic tests). `timeZone` is an IANA name for tests; production leaves it out
 * and the device's local zone is used. `goals` says how many workouts each week needs to count.
 */
export function weeklyStreak(workouts: StreakWorkout[], now: Date, timeZone?: string, goals: readonly GoalPeriod[] = []): WeeklyStreak {
  const current = weekIndex(localDayNumber(now, timeZone));
  const perWeek = countPerWeek(workouts, current, timeZone);
  const counts = (week: number) => (perWeek.get(week) ?? 0) >= goalOfWeek(goals, week);
  const currentWeekDone = counts(current);
  let streak = 0;
  for (let week = currentWeekDone ? current : current - 1; counts(week); week -= 1) streak += 1;
  return { streak, currentWeekDone, currentWeekCount: perWeek.get(current) ?? 0 };
}

export interface WeekSummary {
  /** Monday-Sunday: "7–13 gru", "30 lis – 6 gru", with the year when it is not the current one. */
  label: string;
  /** COMPLETED workouts in the week. */
  count: number;
  /** The goal in force in that week. */
  goal: number;
}

const MONTHS = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"];
const MAX_WEEKS = 52;

function weekLabel(week: number, currentYear: number): string {
  const monday = new Date((week * 7 - 3) * MS_PER_DAY);
  const sunday = new Date((week * 7 + 3) * MS_PER_DAY);
  const day = (d: Date) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  const range = monday.getUTCMonth() === sunday.getUTCMonth() ? `${monday.getUTCDate()}-${day(sunday)}` : `${day(monday)} do ${day(sunday)}`;
  return sunday.getUTCFullYear() === currentYear ? range : `${range} ${sunday.getUTCFullYear()}`;
}

/** Weeks from the current one back to the first workout, empty ones included, at most a year (#257). */
export function weeklyHistory(workouts: StreakWorkout[], now: Date, timeZone?: string, goals: readonly GoalPeriod[] = []): WeekSummary[] {
  const today = localDayNumber(now, timeZone);
  const current = weekIndex(today);
  const perWeek = countPerWeek(workouts, current, timeZone);
  const first = Math.max(Math.min(current, ...perWeek.keys()), current - MAX_WEEKS + 1);
  const currentYear = new Date(today * MS_PER_DAY).getUTCFullYear();
  return Array.from({ length: current - first + 1 }, (_, i) => ({
    label: weekLabel(current - i, currentYear),
    count: perWeek.get(current - i) ?? 0,
    goal: goalOfWeek(goals, current - i),
  }));
}
