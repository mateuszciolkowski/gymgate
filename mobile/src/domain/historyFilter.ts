/**
 * Filters of the completed workouts on Historia → Treningi (ADR 063). Same module as
 * `frontend/src/utils/historyFilter.ts`; fixture `shared/parity/historyFilter.json`.
 */
import { localDayNumber } from "./weeklyStreak";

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

/** How many filters other than the period are set (the badge on "Filtry"). */
export const activeFilterCount = (f: HistoryFilter): number =>
  [f.planId, f.exerciseId, f.gym].filter((v) => v !== null).length + (f.query.trim() ? 1 : 0);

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

/** How many options a filter group shows before its search narrows them (ADR 063). */
export const OPTIONS_SHOWN = 6;

/**
 * The chips of one filter group: with an empty `query` the OPTIONS_SHOWN most used, else every option whose name has
 * all the words (marks ignored); the selected option is always kept, first when it would be cut.
 */
export function visibleOptions(items: readonly HistoryOption[], query: string, selected: string | null): HistoryOption[] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  const hits = words.length ? items.filter((o) => words.every((w) => norm(o.name).includes(w))) : items.slice(0, OPTIONS_SHOWN);
  const chosen = items.find((o) => o.id === selected);
  return chosen && !hits.includes(chosen) ? [chosen, ...hits] : hits;
}
