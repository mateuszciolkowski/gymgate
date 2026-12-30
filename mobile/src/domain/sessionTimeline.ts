/**
 * "Ostatnie treningi" of an exercise as a timeline (ADR 064): sessions grouped by month, identical sets folded
 * ("3 × 8 · 90 kg"), the heaviest set compared with the session before, and the gym (ADR 084).
 * Same module as `frontend/src/utils/sessionTimeline.ts`; fixture `shared/parity/sessionTimeline.json`.
 */
import { formatRest } from "./restTimer";
import { isTimedSet, mainSets, timeText, workSets } from "./timedSets";
import { weightText, type WeightUnit } from "./weightUnit";
import { localDayString } from "./workoutDates";

interface TimelineWorkout {
  id: string;
  status: string;
  workoutDate: string;
  createdAt: string;
  items: Array<{ exerciseId: string; orderInWorkout?: number | null; sets: Array<{ setNumber?: number | null; weight: string | number; repetitions: number; durationSeconds?: number | null; warmUp?: boolean | null }> }>;
}

export interface TimelineSession {
  workoutId: string;
  /** "17 gru". */
  day: string;
  sets: string;
  /** The heaviest (or longest) set against the previous (older) session of that kind; null for the first one. */
  change: "up" | "down" | "same" | null;
  /** The session's gym (ADR 084). */
  gym: string | null;
}
export interface TimelineMonth {
  key: string;
  /** "Grudzień 2026". */
  label: string;
  sessions: TimelineSession[];
}

const MONTHS = ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"];
const SHORT = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"];

/** One set to show: `seconds` for a timed one (ADR 128). */
export interface ShownSet {
  weight: number;
  reps: number;
  seconds?: number;
}

export const shownSet = (s: { weight: string | number; repetitions: number; durationSeconds?: number | null }): ShownSet => ({ weight: Number(s.weight), reps: s.repetitions, ...(s.durationSeconds != null && { seconds: s.durationSeconds }) });

const setText = ({ weight, reps, seconds }: ShownSet, unit: WeightUnit) => (seconds !== undefined ? timeText({ seconds, weight }, unit) : weight > 0 ? `${weightText(weight, unit)} × ${reps}` : `${reps} powt.`);

/** Sets in order, a run of identical ones folded: "3 × 8 · 90 kg", "2 × 10 powt.", "85 kg × 6", "3 × 0:45". */
export function foldSets(sets: readonly ShownSet[], unit: WeightUnit = "kg"): string {
  const runs: Array<ShownSet & { n: number }> = [];
  for (const s of sets) {
    const last = runs.at(-1);
    if (last && last.weight === s.weight && last.reps === s.reps && last.seconds === s.seconds) last.n++;
    else runs.push({ ...s, n: 1 });
  }
  return runs
    .map((r) => (r.n === 1 ? setText(r, unit) : r.seconds !== undefined ? `${r.n} × ${formatRest(r.seconds)}${r.weight > 0 ? ` · ${weightText(r.weight, unit)}` : ""}` : r.weight > 0 ? `${r.n} × ${r.reps} · ${weightText(r.weight, unit)}` : `${r.n} × ${r.reps} powt.`))
    .join(", ");
}

/**
 * The newest `limit` sessions of the exercise in `order`, grouped by local month. `gymOf` names a workout's gym (null
 * without one).
 */
export function sessionTimeline(
  workouts: readonly TimelineWorkout[],
  exerciseId: string,
  { order, limit, gymOf, timeZone, unit = "kg" }: { order: "desc" | "asc"; limit: number; gymOf: (workoutId: string) => string | null; timeZone?: string; unit?: WeightUnit },
): { total: number; months: TimelineMonth[] } {
  const time = (iso: string) => Date.parse(iso);
  const all = workouts
    .filter((w) => w.status === "COMPLETED")
    .sort((a, b) => time(a.workoutDate) - time(b.workoutDate) || time(a.createdAt) - time(b.createdAt) || (a.id < b.id ? -1 : 1))
    .flatMap((w) => {
      const sets = w.items
        .filter((i) => i.exerciseId === exerciseId)
        .sort((a, b) => (a.orderInWorkout ?? 0) - (b.orderInWorkout ?? 0))
        .flatMap((i) => workSets(i.sets).sort((a, b) => (a.setNumber ?? 0) - (b.setNumber ?? 0)))
        .map((s) => ({ ...shownSet(s), durationSeconds: s.durationSeconds }));
      const main = mainSets(sets);
      const timed = main.length > 0 && isTimedSet(main[0]!);
      return sets.length ? [{ w, sets, timed, top: Math.max(...main.map((s) => s.seconds ?? s.weight)) }] : [];
    });
  const sessions = all.map(({ w, sets, timed, top }, i) => {
    // Time is compared with time only, weight with weight.
    const before = all.slice(0, i).reverse().find((s) => s.timed === timed)?.top;
    return {
      workoutId: w.id,
      date: localDayString(new Date(w.workoutDate), timeZone),
      sets: foldSets(sets, unit),
      change: before === undefined ? null : top > before ? ("up" as const) : top < before ? ("down" as const) : ("same" as const),
      gym: gymOf(w.id),
    };
  });
  const picked = sessions.slice(-limit).reverse();
  if (order === "asc") picked.reverse();
  const months: TimelineMonth[] = [];
  for (const { date, ...s } of picked) {
    const [y, m, d] = date.split("-").map(Number);
    const key = date.slice(0, 7);
    if (months.at(-1)?.key !== key) months.push({ key, label: `${MONTHS[m - 1]} ${y}`, sessions: [] });
    months.at(-1)!.sessions.push({ ...s, day: `${d} ${SHORT[m - 1]}` });
  }
  return { total: sessions.length, months };
}
