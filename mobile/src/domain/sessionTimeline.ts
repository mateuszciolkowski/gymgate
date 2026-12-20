/**
 * "Ostatnie sesje" of an exercise as a timeline (ADR 064): sessions grouped by month, identical sets folded
 * ("3 × 8 · 90 kg"), the heaviest set compared with the session before, and the gym when there are several.
 * Same module as `frontend/src/utils/sessionTimeline.ts`; fixture `shared/parity/sessionTimeline.json`.
 */
import { formatNumber } from "./numberFormat";
import { localDayString } from "./workoutDates";

interface TimelineWorkout {
  id: string;
  status: string;
  workoutDate: string;
  createdAt: string;
  items: Array<{ exerciseId: string; orderInWorkout?: number | null; sets: Array<{ setNumber?: number | null; weight: string | number; repetitions: number }> }>;
}

export interface TimelineSession {
  workoutId: string;
  /** "17 gru". */
  day: string;
  sets: string;
  /** The heaviest set against the previous (older) session; null for the first one. */
  change: "up" | "down" | "same" | null;
  /** Only when the sessions span more than one gym. */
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

const setText = (weight: number, reps: number) => (weight > 0 ? `${formatNumber(weight)} kg × ${reps}` : `${reps} powt.`);

/** Sets in order, a run of identical ones folded: "3 × 8 · 90 kg", "2 × 10 powt.", "85 kg × 6". */
export function foldSets(sets: ReadonlyArray<{ weight: number; reps: number }>): string {
  const runs: Array<{ weight: number; reps: number; n: number }> = [];
  for (const s of sets) {
    const last = runs.at(-1);
    if (last && last.weight === s.weight && last.reps === s.reps) last.n++;
    else runs.push({ ...s, n: 1 });
  }
  return runs
    .map((r) => (r.n === 1 ? setText(r.weight, r.reps) : r.weight > 0 ? `${r.n} × ${r.reps} · ${formatNumber(r.weight)} kg` : `${r.n} × ${r.reps} powt.`))
    .join(", ");
}

/**
 * The newest `limit` sessions of the exercise in `order`, grouped by local month. `gymOf` names a workout's gym (null
 * without one); a gym is shown on each session only when the sessions of the exercise were at more than one.
 */
export function sessionTimeline(
  workouts: readonly TimelineWorkout[],
  exerciseId: string,
  { order, limit, gymOf, timeZone }: { order: "desc" | "asc"; limit: number; gymOf: (workoutId: string) => string | null; timeZone?: string },
): { total: number; months: TimelineMonth[] } {
  const time = (iso: string) => Date.parse(iso);
  const all = workouts
    .filter((w) => w.status === "COMPLETED")
    .sort((a, b) => time(a.workoutDate) - time(b.workoutDate) || time(a.createdAt) - time(b.createdAt) || (a.id < b.id ? -1 : 1))
    .flatMap((w) => {
      const sets = w.items
        .filter((i) => i.exerciseId === exerciseId)
        .sort((a, b) => (a.orderInWorkout ?? 0) - (b.orderInWorkout ?? 0))
        .flatMap((i) => [...i.sets].sort((a, b) => (a.setNumber ?? 0) - (b.setNumber ?? 0)))
        .map((s) => ({ weight: Number(s.weight), reps: s.repetitions }));
      return sets.length ? [{ w, sets, top: Math.max(...sets.map((s) => s.weight)) }] : [];
    });
  const showGym = new Set(all.map(({ w }) => gymOf(w.id))).size > 1;
  const sessions = all.map(({ w, sets, top }, i) => {
    const before = all[i - 1]?.top;
    return {
      workoutId: w.id,
      date: localDayString(new Date(w.workoutDate), timeZone),
      sets: foldSets(sets),
      change: before === undefined ? null : top > before ? ("up" as const) : top < before ? ("down" as const) : ("same" as const),
      gym: showGym ? gymOf(w.id) : null,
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
