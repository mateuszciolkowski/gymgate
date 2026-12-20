/**
 * Stats of the summary card on the Treningi screen; the user picks 3 of them. Mirrors
 * `frontend/src/utils/summaryStats.ts` (only the plural import differs); fixture `shared/parity/summaryStats.json`.
 */
import { plural, setsWord, workoutsWord } from "./formatters";
import { weightTile, type BodyWeight } from "./bodyWeight";
import { estimate1RM } from "./strengthMetrics";
import { localDayString } from "./workoutDates";
import { goalOfWeek, localDayNumber, weekIndex, weeklyStreak, type GoalPeriod } from "./weeklyStreak";

export const SUMMARY_STAT_IDS = [
  "weekThisGoal",
  "weekStreak",
  "workoutsThisYear",
  "setsThisYear",
  "timeThisMonth",
  "lastWorkout",
  "recordsThisMonth",
  "weekToGoal",
  "bodyWeight",
] as const;
export type SummaryStatId = (typeof SUMMARY_STAT_IDS)[number];

export interface SummaryStat {
  label: string;
  value: string;
  unit: string;
}

/** Longer names for the picker rows; the card uses the short `label`. */
export const SUMMARY_STAT_NAMES: Record<SummaryStatId, string> = {
  weekThisGoal: "Treningi w tym tygodniu",
  weekStreak: "Seria tygodni",
  workoutsThisYear: "Treningi w tym roku",
  setsThisYear: "Serie w tym roku",
  timeThisMonth: "Czas w tym miesiącu",
  lastWorkout: "Ostatni trening",
  recordsThisMonth: "Rekordy w tym miesiącu",
  weekToGoal: "Do celu w tym tygodniu",
  bodyWeight: "Waga ciała",
};

export const SUMMARY_STATS_COUNT = 3;
/** Without "Waga" (ADR 061): with tracking it is appended by `cardStats`, without it only an explicit pick shows it. */
export const DEFAULT_SUMMARY_STATS: SummaryStatId[] = ["weekThisGoal", "weekStreak", "workoutsThisYear"];
export const SUMMARY_STATS_STORAGE_KEY = "gymgate-summary-stats";
/** Set once the saved choice went through `migrateSummaryStats` on this device. */
export const SUMMARY_STATS_MIGRATED_KEY = "gymgate-summary-stats-migrated";

/** The chosen stats from device storage: exactly 3 distinct known ids, otherwise the default. */
export function parseSummaryStats(raw: string | null): SummaryStatId[] {
  try {
    const list: unknown = JSON.parse(raw ?? "null");
    if (
      Array.isArray(list) &&
      list.length === SUMMARY_STATS_COUNT &&
      new Set(list).size === SUMMARY_STATS_COUNT &&
      list.every((id) => (SUMMARY_STAT_IDS as readonly unknown[]).includes(id))
    )
      return list as SummaryStatId[];
  } catch {
    // broken storage: the default below
  }
  return DEFAULT_SUMMARY_STATS;
}

/** "Śledzenie wagi" on the device (ADR 053): "1" on, "0" off; never set, on only when the account already has a logged weight. */
export const WEIGHT_TRACKING_STORAGE_KEY = "gymgate-weight-button";
export const parseWeightTracking = (raw: string | null, hasLog: boolean): boolean => raw === "1" || (raw !== "0" && hasLog);

/** How many tiles the user picks (ADR 053): with weight tracking "Waga" is always the third, so two. */
export const pickedStatsCount = (tracking: boolean): number => (tracking ? SUMMARY_STATS_COUNT - 1 : SUMMARY_STATS_COUNT);

/**
 * The tiles on the card (ADR 053, 061): with tracking the picked stats without "Waga", then "Waga" last; without it
 * "Waga" is an ordinary pick. Gaps are filled in list order, never with "Waga".
 */
export function cardStats(chosen: readonly SummaryStatId[], tracking: boolean): SummaryStatId[] {
  const n = pickedStatsCount(tracking);
  const picked = (tracking ? chosen.filter((id) => id !== "bodyWeight") : [...chosen]).slice(0, n);
  for (const id of SUMMARY_STAT_IDS) if (picked.length < n && id !== "bodyWeight" && !picked.includes(id)) picked.push(id);
  return tracking ? [...picked, "bodyWeight"] : picked;
}

/** One-time swap of a saved choice (ADR 045): "Ten rok" becomes "Waga" in the same place, unless "Waga" is already there. */
export function migrateSummaryStats(ids: SummaryStatId[]): SummaryStatId[] {
  return ids.includes("bodyWeight") ? ids : ids.map((id) => (id === "workoutsThisYear" ? "bodyWeight" : id));
}

interface StatsWorkout {
  id: string;
  status: string;
  workoutDate: string;
  createdAt: string;
  durationSeconds?: number | null;
  items: Array<{ exerciseId: string; sets: Array<{ weight: string | number; repetitions: number }> }>;
}

export interface SummarySettings {
  /** Weekly goals over time (account or device); null when the user never set one. */
  goals: readonly GoalPeriod[] | null;
  /** IANA zone for tests; production leaves it out (device zone). */
  timeZone?: string;
  /** The account's body weight log (ADR 038) for the "Waga" tile; none = an empty log. */
  bodyWeights?: readonly BodyWeight[];
}

const DAY_MS = 86_400_000;
const yearMonth = (day: number) => {
  const d = new Date(day * DAY_MS);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
};
const time = (iso: string) => new Date(iso).getTime();

/** Every option of the card, so the picker can preview them. `now` is passed in (deterministic tests). */
export function summaryStats(workouts: StatsWorkout[], now: Date, { goals, timeZone, bodyWeights }: SummarySettings): Record<SummaryStatId, SummaryStat> {
  const today = localDayNumber(now, timeZone);
  const { y, m } = yearMonth(today);
  const done = workouts
    .filter((w) => w.status === "COMPLETED" && !Number.isNaN(time(w.workoutDate)))
    .map((w) => ({ w, day: localDayNumber(new Date(w.workoutDate), timeZone) }))
    .filter((d) => d.day <= today)
    .sort((a, b) => time(a.w.workoutDate) - time(b.w.workoutDate) || time(a.w.createdAt) - time(b.w.createdAt) || (a.w.id < b.w.id ? -1 : 1));
  const thisYear = done.filter((d) => yearMonth(d.day).y === y);
  const inMonth = (day: number) => yearMonth(day).y === y && yearMonth(day).m === m;
  const thisMonth = thisYear.filter((d) => inMonth(d.day)).map((d) => d.w);

  const workoutCount = thisYear.length;
  const sets = thisYear.reduce((n, d) => n + d.w.items.reduce((k, i) => k + i.sets.length, 0), 0);
  const minutes = Math.floor(thisMonth.reduce((n, w) => n + (w.durationSeconds ?? 0), 0) / 60);
  const hours = Math.floor(minutes / 60);

  const { streak, currentWeekCount } = weeklyStreak(workouts, now, timeZone, goals ?? []);
  const goal = goals ? goalOfWeek(goals, weekIndex(today)) : null;
  const left = goal ? Math.max(0, goal - currentWeekCount) : null;

  const last = done.at(-1);
  const daysAgo = last ? today - last.day : null;

  // Best e1RM per exercise before each workout; a workout beating it counts once per exercise.
  const best = new Map<string, number>();
  let records = 0;
  for (const { w, day } of done) {
    const sessionBest = new Map<string, number>();
    for (const i of w.items)
      for (const s of i.sets) sessionBest.set(i.exerciseId, Math.max(sessionBest.get(i.exerciseId) ?? 0, estimate1RM(s.weight, s.repetitions)));
    for (const [exerciseId, e1rm] of sessionBest) {
      const before = best.get(exerciseId);
      if (before !== undefined && e1rm > before && inMonth(day)) records++;
      best.set(exerciseId, Math.max(before ?? 0, e1rm));
    }
  }

  return {
    weekThisGoal: goal
      ? { label: "Ten tydzień", value: `${currentWeekCount}/${goal}`, unit: workoutsWord(goal) }
      : { label: "Ten tydzień", value: String(currentWeekCount), unit: workoutsWord(currentWeekCount) },
    weekStreak: { label: "Seria", value: String(streak), unit: "tyg." },
    workoutsThisYear: { label: "Ten rok", value: String(workoutCount), unit: workoutsWord(workoutCount) },
    setsThisYear: { label: "Serie", value: String(sets), unit: `${setsWord(sets)} · ten rok` },
    timeThisMonth: { label: "Czas", value: hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`, unit: "ten mies." },
    lastWorkout:
      daysAgo === null
        ? { label: "Ostatnio", value: "–", unit: "" }
        : daysAgo === 0
          ? { label: "Ostatnio", value: "dziś", unit: "" }
          : daysAgo === 1
            ? { label: "Ostatnio", value: "wczoraj", unit: "" }
            : { label: "Ostatnio", value: String(daysAgo), unit: `${plural(daysAgo, "dzień", "dni", "dni")} temu` },
    recordsThisMonth: { label: "Rekordy", value: String(records), unit: "ten mies." },
    weekToGoal:
      left === null
        ? { label: "Do celu", value: "–", unit: "brak celu" }
        : left === 0
          ? { label: "Do celu", value: "✓", unit: "cel zrobiony" }
          : { label: "Do celu", value: String(left), unit: workoutsWord(left) },
    bodyWeight: { label: "Waga", ...weightTile([...(bodyWeights ?? [])], localDayString(now, timeZone)) },
  };
}
