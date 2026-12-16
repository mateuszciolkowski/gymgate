/**
 * Stats of the summary card on the Treningi screen; the user picks 3 of them. Mirrors
 * `frontend/src/utils/summaryStats.ts` (only the plural import differs); fixture `shared/parity/summaryStats.json`.
 */
import { plural, setsWord, workoutsWord } from "./formatters";
import { estimate1RM } from "./strengthMetrics";
import { goalOfWeek, localDayNumber, weekIndex, weeklyStreak, type GoalPeriod } from "./weeklyStreak";

export const SUMMARY_STAT_IDS = [
  "weekThisGoal",
  "weekStreak",
  "workoutsThisYear",
  "setsThisYear",
  "volumeThisMonth",
  "timeThisMonth",
  "lastWorkout",
  "recordsThisMonth",
] as const;
export type SummaryStatId = (typeof SUMMARY_STAT_IDS)[number];

export interface SummaryStat {
  label: string;
  value: string;
  unit: string;
}

export const SUMMARY_STATS_COUNT = 3;
export const DEFAULT_SUMMARY_STATS: SummaryStatId[] = ["weekThisGoal", "weekStreak", "workoutsThisYear"];
export const SUMMARY_STATS_STORAGE_KEY = "gymgate-summary-stats";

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
}

const DAY_MS = 86_400_000;
const yearMonth = (day: number) => {
  const d = new Date(day * DAY_MS);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
};
const time = (iso: string) => new Date(iso).getTime();

/** Every option of the card, so the picker can preview them. `now` is passed in (deterministic tests). */
export function summaryStats(workouts: StatsWorkout[], now: Date, { goals, timeZone }: SummarySettings): Record<SummaryStatId, SummaryStat> {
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
  const kg = thisMonth.reduce((n, w) => n + w.items.reduce((k, i) => k + i.sets.reduce((v, s) => v + (Number(s.weight) || 0) * s.repetitions, 0), 0), 0);
  const minutes = Math.floor(thisMonth.reduce((n, w) => n + (w.durationSeconds ?? 0), 0) / 60);
  const hours = Math.floor(minutes / 60);

  const { streak, currentWeekCount } = weeklyStreak(workouts, now, timeZone, goals ?? []);
  const goal = goals ? goalOfWeek(goals, weekIndex(today)) : null;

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
      ? { label: "Ten tydzień", value: `${currentWeekCount}/${goal}`, unit: "treningów" }
      : { label: "Ten tydzień", value: String(currentWeekCount), unit: workoutsWord(currentWeekCount) },
    weekStreak: { label: "Seria", value: String(streak), unit: "tyg." },
    workoutsThisYear: { label: "Ten rok", value: String(workoutCount), unit: workoutsWord(workoutCount) },
    setsThisYear: { label: "Serie w tym roku", value: String(sets), unit: setsWord(sets) },
    volumeThisMonth: { label: "Objętość (miesiąc)", value: (kg / 1000).toFixed(1).replace(".", ","), unit: "t" },
    timeThisMonth: { label: "Czas (miesiąc)", value: hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`, unit: "" },
    lastWorkout:
      daysAgo === null
        ? { label: "Ostatni trening", value: "–", unit: "" }
        : daysAgo === 0
          ? { label: "Ostatni trening", value: "dziś", unit: "" }
          : daysAgo === 1
            ? { label: "Ostatni trening", value: "wczoraj", unit: "" }
            : { label: "Ostatni trening", value: String(daysAgo), unit: `${plural(daysAgo, "dzień", "dni", "dni")} temu` },
    recordsThisMonth: { label: "Rekordy (miesiąc)", value: String(records), unit: plural(records, "rekord", "rekordy", "rekordów") },
  };
}
