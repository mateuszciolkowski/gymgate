/**
 * Filters, months and weeks of the completed workouts on Historia → Treningi (ADR 063, 078, 093). Same module as
 * `frontend/src/utils/historyFilter.ts`; fixture `shared/parity/historyFilter.json`.
 */
import { workoutsWord } from "./formatters";
import { goalOfWeek, localDayNumber, weekIndex, type GoalPeriod, type StreakWorkout } from "./weeklyStreak";

export type HistoryPeriod = "all" | "month" | "3months" | "year";
export const HISTORY_PERIODS: ReadonlyArray<{ id: HistoryPeriod; label: string }> = [
  { id: "all", label: "Wszystko" },
  { id: "month", label: "Ten miesiąc" },
  { id: "3months", label: "3 miesiące" },
  { id: "year", label: "Ten rok" },
];
/** Plan filter value for workouts started without a plan. */
export const NO_PLAN = "none";

export interface HistoryFilter {
  period: HistoryPeriod;
  /** A plan id, NO_PLAN, or null for any. */
  planId: string | null;
  exerciseId: string | null;
  /** The gym's id, or its name for a workout without one; null for any. */
  gym: string | null;
  query: string;
}
export const EMPTY_HISTORY_FILTER: HistoryFilter = { period: "all", planId: null, exerciseId: null, gym: null, query: "" };

interface FilterWorkout {
  status: string;
  workoutDate: string;
  workoutName?: string | null;
  gymName?: string | null;
  gymId?: string | null;
  workoutPlanId?: string | null;
  items: Array<{ exerciseId: string; exercise?: { name: string } | null }>;
}
export interface HistoryOption {
  id: string;
  name: string;
}

const DAY_MS = 86_400_000;
const gymKey = (w: FilterWorkout) => w.gymId ?? w.gymName ?? null;
/** Lower case without Polish marks, so "lawka" finds "ławka". */
const norm = (s: string) => s.toLocaleLowerCase("pl").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l");

/** The completed workouts that pass every set filter; the period counts local calendar days up to `now`. */
export function filterHistory<W extends FilterWorkout>(workouts: readonly W[], f: HistoryFilter, now: Date, timeZone?: string): W[] {
  const today = localDayNumber(now, timeZone);
  const date = new Date(today * DAY_MS);
  const [y, m] = [date.getUTCFullYear(), date.getUTCMonth()];
  const inPeriod = (day: number) => {
    const d = new Date(day * DAY_MS);
    if (f.period === "month") return d.getUTCFullYear() === y && d.getUTCMonth() === m;
    if (f.period === "year") return d.getUTCFullYear() === y;
    if (f.period === "3months") return day > today - 91;
    return true;
  };
  const words = norm(f.query).split(/\s+/).filter(Boolean);
  return workouts.filter((w) => {
    if (w.status !== "COMPLETED") return false;
    if (!inPeriod(localDayNumber(new Date(w.workoutDate), timeZone))) return false;
    if (f.planId !== null && (w.workoutPlanId ?? NO_PLAN) !== f.planId) return false;
    if (f.exerciseId !== null && !w.items.some((i) => i.exerciseId === f.exerciseId)) return false;
    if (f.gym !== null && gymKey(w) !== f.gym) return false;
    const text = norm([w.workoutName, w.gymName, ...w.items.map((i) => i.exercise?.name)].filter(Boolean).join(" "));
    return words.every((word) => text.includes(word));
  });
}

/**
 * What the filter sheet offers, from the completed workouts: plans (name from `planNames`, else the newest workout's
 * name; "Bez planu" last), exercises and gyms, the most used first, ties by name.
 */
export function historyOptions(workouts: readonly FilterWorkout[], planNames: Readonly<Record<string, string>>) {
  const done = workouts.filter((w) => w.status === "COMPLETED").sort((a, b) => Date.parse(b.workoutDate) - Date.parse(a.workoutDate));
  const plans = new Map<string, { name: string; n: number }>();
  const exercises = new Map<string, { name: string; n: number }>();
  const gyms = new Map<string, { name: string; n: number }>();
  const add = (map: Map<string, { name: string; n: number }>, id: string, name: string) => map.set(id, { name: map.get(id)?.name ?? name, n: (map.get(id)?.n ?? 0) + 1 });
  for (const w of done) {
    const plan = w.workoutPlanId ?? NO_PLAN;
    add(plans, plan, plan === NO_PLAN ? "Bez planu" : (planNames[plan] ?? w.workoutName ?? "Plan"));
    for (const i of new Map(w.items.map((i) => [i.exerciseId, i])).values()) add(exercises, i.exerciseId, i.exercise?.name ?? "Ćwiczenie");
    const gym = gymKey(w);
    if (gym !== null) add(gyms, gym, w.gymName ?? "Siłownia");
  }
  const list = (map: Map<string, { name: string; n: number }>) =>
    [...map].sort((a, b) => b[1].n - a[1].n || a[1].name.localeCompare(b[1].name, "pl")).map(([id, v]) => ({ id, name: v.name }));
  const planList = list(plans);
  return {
    plans: [...planList.filter((p) => p.id !== NO_PLAN), ...planList.filter((p) => p.id === NO_PLAN)],
    exercises: list(exercises),
    gyms: list(gyms),
  };
}

/** The options of one filter list whose name has every word of `query` (marks ignored), in order; all for an empty one. */
export function searchOptions(items: readonly HistoryOption[], query: string): HistoryOption[] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  return items.filter((o) => words.every((w) => norm(o.name).includes(w)));
}

export interface HistoryFilterChip {
  /** The field of the filter this chip clears. */
  key: keyof HistoryFilter;
  label: string;
}
/** The set filters as the removable labels above the list (ADR 078). */
export function filterChips(f: HistoryFilter, options: ReturnType<typeof historyOptions>): HistoryFilterChip[] {
  const name = (items: readonly HistoryOption[], id: string, fallback: string) => items.find((o) => o.id === id)?.name ?? fallback;
  const chips: HistoryFilterChip[] = [];
  if (f.period !== "all") chips.push({ key: "period", label: HISTORY_PERIODS.find((p) => p.id === f.period)!.label });
  if (f.exerciseId !== null) chips.push({ key: "exerciseId", label: name(options.exercises, f.exerciseId, "Ćwiczenie") });
  if (f.planId !== null) chips.push({ key: "planId", label: name(options.plans, f.planId, "Plan") });
  if (f.gym !== null) chips.push({ key: "gym", label: name(options.gyms, f.gym, "Siłownia") });
  if (f.query.trim()) chips.push({ key: "query", label: `„${f.query.trim()}”` });
  return chips;
}

/** The button that closes the filter window and shows the list. */
export const resultsLabel = (n: number): string => (n === 0 ? "Brak treningów" : `Pokaż ${n} ${workoutsWord(n)}`);

const MONTHS = ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"];
const MONTHS_OF = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"];
const WEEKDAYS = ["nd", "pon", "wt", "śr", "czw", "pt", "sob"];

export interface HistoryWeek<W> {
  key: string;
  /** "Ten tydzień", "14–20 grudnia", "30 listopada – 6 grudnia". */
  label: string;
  /** "2 z 3", "3 z 3, cel zrobiony", or "2 treningi" with a goal of one; null when the list is filtered. */
  result: string | null;
  goalDone: boolean;
  rows: Array<{ workout: W; day: number; weekday: string }>;
}
export interface HistoryMonth<W> {
  key: string;
  /** "Grudzień 2026". */
  label: string;
  count: number;
  weeks: HistoryWeek<W>[];
}

function weekName(week: number, current: number): string {
  if (week === current) return "Ten tydzień";
  const [from, to] = [new Date((week * 7 - 3) * DAY_MS), new Date((week * 7 + 3) * DAY_MS)];
  const end = `${to.getUTCDate()} ${MONTHS_OF[to.getUTCMonth()]}`;
  return from.getUTCMonth() === to.getUTCMonth() ? `${from.getUTCDate()}-${end}` : `${from.getUTCDate()} ${MONTHS_OF[from.getUTCMonth()]} do ${end}`;
}

/**
 * The already sorted workouts by local month and, inside it, by week (Monday to Sunday), with the day of each row
 * (ADR 078, 093). A week across two months stands in both, each part with its own rows. `goal` gives the result of a
 * whole week from every workout; it is left out while the list is filtered, where a week shows only a part.
 */
export function historyMonths<W extends { workoutDate: string }>(
  workouts: readonly W[],
  now: Date,
  goal: { all: readonly StreakWorkout[]; goals: readonly GoalPeriod[] } | null,
  timeZone?: string,
): HistoryMonth<W>[] {
  const dayOf = (iso: string) => localDayNumber(new Date(iso), timeZone);
  const current = weekIndex(localDayNumber(now, timeZone));
  const done = new Map<number, number>();
  for (const w of goal?.all ?? []) {
    if (w.status !== "COMPLETED" || w.outsideGoal) continue;
    const week = weekIndex(dayOf(w.workoutDate));
    done.set(week, (done.get(week) ?? 0) + 1);
  }
  const result = (week: number) => {
    if (!goal) return { result: null, goalDone: false };
    const [n, target] = [done.get(week) ?? 0, goalOfWeek(goal.goals, week)];
    if (target === 1) return { result: `${n} ${workoutsWord(n)}`, goalDone: false };
    return { result: `${n} z ${target}${n >= target ? ", cel zrobiony" : ""}`, goalDone: n >= target };
  };
  const months: HistoryMonth<W>[] = [];
  for (const workout of workouts) {
    const day = dayOf(workout.workoutDate);
    const d = new Date(day * DAY_MS);
    const key = d.toISOString().slice(0, 7);
    if (months.at(-1)?.key !== key) months.push({ key, label: `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`, count: 0, weeks: [] });
    const month = months.at(-1)!;
    const week = weekIndex(day);
    const weekKey = `${key}-${week}`;
    if (month.weeks.at(-1)?.key !== weekKey) month.weeks.push({ key: weekKey, label: weekName(week, current), ...result(week), rows: [] });
    month.count += 1;
    month.weeks.at(-1)!.rows.push({ workout, day: d.getUTCDate(), weekday: WEEKDAYS[d.getUTCDay()]! });
  }
  return months;
}
