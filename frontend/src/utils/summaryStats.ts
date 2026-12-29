/**
 * Stats of the summary card on the Treningi screen; the user picks 3 of them. Mirrors
 * `mobile/src/domain/summaryStats.ts` (only the plural import differs); fixture `shared/parity/summaryStats.json`.
 */
import { fmtDuration } from "./formatDuration";
import { plural, setsWord, workoutsWord } from "./plural";
import { weightOn, weightTile, type BodyWeight } from "./bodyWeight";
import { formatNumber } from "./numberFormat";
import { estimate1RM } from "./strengthMetrics";
import { timeText } from "./timedSets";
import { fromKg, type WeightUnit } from "./weightUnit";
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
  "lastRecord",
  "streakBest",
  "favouriteExercise",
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
  lastRecord: "Ostatni rekord",
  streakBest: "Najdłuższa seria tygodni",
  favouriteExercise: "Ulubione ćwiczenie miesiąca",
  bodyWeight: "Waga ciała",
};

export const SUMMARY_STATS_COUNT = 3;
/** Not what Statystyki shows right below: the streak and the year (ADR 112). Without "Waga" (ADR 061): with tracking it is appended by `cardStats`, without it only an explicit pick shows it. */
export const DEFAULT_SUMMARY_STATS: SummaryStatId[] = ["weekThisGoal", "recordsThisMonth", "lastRecord"];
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

/** "Zapisywanie wagi" on the device (ADR 053): "1" on, "0" off; never set, on only when the account already has a logged weight. */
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
  items: Array<{ exerciseId: string; exercise?: { name: string } | null; sets: Array<{ weight: string | number; repetitions: number; durationSeconds?: number | null }> }>;
}

export interface SummarySettings {
  /** Weekly goals over time (account or device); null when the user never set one. */
  goals: readonly GoalPeriod[] | null;
  /** IANA zone for tests; production leaves it out (device zone). */
  timeZone?: string;
  /** The account's body weight log (ADR 038) for the "Waga" tile; none = an empty log. */
  bodyWeights?: readonly BodyWeight[];
  /** Unit of the "Rekord" tile (ADR 086). */
  unit?: WeightUnit;
}

const DAY_MS = 86_400_000;
const yearMonth = (day: number) => {
  const d = new Date(day * DAY_MS);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
};
const time = (iso: string) => new Date(iso).getTime();
const daysAgoWord = (n: number) => (n === 0 ? "dziś" : n === 1 ? "wczoraj" : `${n} ${plural(n, "dzień", "dni", "dni")} temu`);
const isoDay = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY_MS);

/** "Waga" with the change since the newest entry 30+ days before the last one (ADR 062); the plain tile without one. */
function weightStat(log: BodyWeight[], today: string): SummaryStat {
  const tile = { label: "Waga", ...weightTile(log, today) };
  const last = weightOn(log, today);
  const before = last && log.filter((e) => isoDay(e.date) <= isoDay(last.date) - 30).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (!last || !before) return tile;
  const diff = Math.round((last.kg - before.kg) * 10) / 10;
  return { ...tile, unit: diff === 0 ? "bez zmian · 30 dni" : `${diff > 0 ? "+" : ""}${formatNumber(diff, 1)} kg · 30 dni` };
}

/** Every option of the card, so the picker can preview them. `now` is passed in (deterministic tests). */
export function summaryStats(workouts: StatsWorkout[], now: Date, { goals, timeZone, bodyWeights, unit = "kg" }: SummarySettings): Record<SummaryStatId, SummaryStat> {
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
  // Whole hours from 10 h on: the minutes no longer matter in a month and would not fit the tile.
  const seconds = thisMonth.reduce((n, w) => n + (w.durationSeconds ?? 0), 0);

  const { streak, currentWeekCount } = weeklyStreak(workouts, now, timeZone, goals ?? []);
  const goal = goals ? goalOfWeek(goals, weekIndex(today)) : null;
  const left = goal ? Math.max(0, goal - currentWeekCount) : null;

  const last = done.at(-1);
  const daysAgo = last ? today - last.day : null;

  const names = new Map<string, string>();
  for (const { w } of done) for (const i of w.items) if (i.exercise?.name) names.set(i.exerciseId, i.exercise.name);
  const nameOf = (id: string) => names.get(id) ?? "Ćwiczenie";

  // Best e1RM (or time, ADR 128) per exercise before each workout; a workout beating it counts once per exercise.
  const best = new Map<string, number>();
  let records = 0;
  let lastRecord: { day: number; exerciseId: string; weight: number; reps: number; seconds?: number } | null = null;
  for (const { w, day } of done) {
    const sessionBest = new Map<string, { exerciseId: string; value: number; weight: number; reps: number; seconds?: number }>();
    for (const i of w.items)
      for (const s of i.sets) {
        const seconds = s.durationSeconds ?? undefined;
        const key = seconds === undefined ? i.exerciseId : `${i.exerciseId}:time`;
        // Equal times: the heavier one, as `beatsTime` has it.
        const value = seconds !== undefined ? seconds + Number(s.weight) / 1e5 : estimate1RM(s.weight, s.repetitions);
        if (value > (sessionBest.get(key)?.value ?? 0)) sessionBest.set(key, { exerciseId: i.exerciseId, value, weight: Number(s.weight), reps: s.repetitions, ...(seconds !== undefined && { seconds }) });
      }
    for (const [key, top] of sessionBest) {
      const before = best.get(key);
      if (before !== undefined && top.value > before) {
        if (inMonth(day)) records++;
        lastRecord = { day, exerciseId: top.exerciseId, weight: top.weight, reps: top.reps, seconds: top.seconds };
      }
      best.set(key, Math.max(before ?? 0, top.value));
    }
  }

  // Longest run of weeks that met their goal (none = 1 a week); the current week extends a run only once met.
  const perWeek = new Map<number, number>();
  for (const { day } of done) perWeek.set(weekIndex(day), (perWeek.get(weekIndex(day)) ?? 0) + 1);
  const thisWeek = weekIndex(today);
  let streakBest = streak;
  let run = 0;
  for (let week = Math.min(thisWeek, ...perWeek.keys()); week <= thisWeek; week++) {
    if ((perWeek.get(week) ?? 0) >= goalOfWeek(goals ?? [], week)) streakBest = Math.max(streakBest, ++run);
    else if (week !== thisWeek) run = 0;
  }

  // The exercise done in the most workouts this month; a tie goes to the one done last.
  const sessions = new Map<string, { count: number; last: number }>();
  for (const { w, day } of done.filter((d) => inMonth(d.day)))
    for (const id of new Set(w.items.filter((i) => i.sets.length > 0).map((i) => i.exerciseId))) sessions.set(id, { count: (sessions.get(id)?.count ?? 0) + 1, last: day });
  const favourite = [...sessions].sort((a, b) => b[1].count - a[1].count || b[1].last - a[1].last)[0];

  return {
    weekThisGoal: goal
      ? { label: "Ten tydzień", value: `${currentWeekCount}/${goal}`, unit: workoutsWord(goal) }
      : { label: "Ten tydzień", value: String(currentWeekCount), unit: workoutsWord(currentWeekCount) },
    weekStreak: { label: "Seria", value: String(streak), unit: "tyg." },
    workoutsThisYear: { label: "Ten rok", value: String(workoutCount), unit: workoutsWord(workoutCount) },
    setsThisYear: { label: "Serie", value: String(sets), unit: `${setsWord(sets)} · ten rok` },
    timeThisMonth: { label: "Czas", value: fmtDuration(seconds < 36_000 ? seconds : seconds - (seconds % 3600)), unit: "ten mies." },
    lastWorkout:
      daysAgo === null
        ? { label: "Ostatnio", value: "Brak", unit: "" }
        : daysAgo === 0
          ? { label: "Ostatnio", value: "dziś", unit: "" }
          : daysAgo === 1
            ? { label: "Ostatnio", value: "wczoraj", unit: "" }
            : { label: "Ostatnio", value: String(daysAgo), unit: `${plural(daysAgo, "dzień", "dni", "dni")} temu` },
    recordsThisMonth: { label: "Rekordy", value: String(records), unit: "ten mies." },
    weekToGoal:
      left === null
        ? { label: "Do celu", value: "Brak", unit: "celu" }
        : left === 0
          ? { label: "Do celu", value: "✓", unit: "cel zrobiony" }
          : { label: "Do celu", value: String(left), unit: workoutsWord(left) },
    lastRecord: lastRecord
      ? {
          label: "Rekord",
          value: lastRecord.seconds !== undefined ? timeText({ seconds: lastRecord.seconds, weight: lastRecord.weight }, unit) : lastRecord.weight > 0 ? `${formatNumber(fromKg(lastRecord.weight, unit), 1)} ${unit} × ${lastRecord.reps}` : `${lastRecord.reps} powt.`,
          unit: `${nameOf(lastRecord.exerciseId)} · ${daysAgoWord(today - lastRecord.day)}`,
        }
      : { label: "Rekord", value: "Jeszcze", unit: "przed Tobą" },
    streakBest: { label: "Rekord serii", value: String(streakBest), unit: `tyg. · teraz ${streak}` },
    favouriteExercise: favourite
      ? { label: "Ulubione", value: nameOf(favourite[0]), unit: `${favourite[1].count}× · ten mies.` }
      : { label: "Ulubione", value: "Brak", unit: "ten mies." },
    bodyWeight: weightStat([...(bodyWeights ?? [])], localDayString(now, timeZone)),
  };
}
