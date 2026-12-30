/**
 * Sets done for time (#591, ADR 128): a set holds repetitions or seconds, and the two kinds never mix. Same module in the
 * PWA (`frontend/src/utils/timedSets.ts`); fixture `shared/parity/timedSets.json`.
 */
import { formatRest } from "./restTimer";
import { weightText, type WeightUnit } from "./weightUnit";

interface Kind {
  durationSeconds?: number | null;
  warmUp?: boolean | null;
}
interface AnySet extends Kind {
  weight: string | number;
}

export const isTimedSet = (set: Kind): boolean => set.durationSeconds != null;
/** The sets that count: a warm-up (ADR 154) is left out of records, kilograms, set counts and hints. */
export const workSets = <S extends { warmUp?: boolean | null }>(sets: readonly S[]): S[] => sets.filter((s) => !s.warmUp);
/** The option in Ustawienia → "Podpowiedzi i przerwa", on the device, off until switched on. */
export const WARM_UP_STORAGE_KEY = "gymgate-warm-up";

/** "Zapas powtórzeń" (ADR 157), on the device, off until switched on. */
export const RESERVE_STORAGE_KEY = "gymgate-reserve";
/** What a new set is saved with when the option is on; the user changes only the exceptions (ADR 158). */
export const USUAL_RESERVE = 2;
/** Repetitions left after a set; the last one means "or more". */
export const RESERVE_CHOICES = [0, 1, 2, 3, 4] as const;
export const reserveText = (left: number): string => (left >= 4 ? "4+" : String(left));
/** The number each set shows, "Seria N": a warm-up takes none, so it gets the number of the set after it. */
export const setPlaces = (sets: readonly { warmUp?: boolean | null }[]): number[] => sets.map((_, i) => workSets(sets.slice(0, i)).length + 1);
export const repSets = <S extends Kind>(sets: readonly S[]): S[] => sets.filter((s) => !s.warmUp && !isTimedSet(s));
export const timedSets = <S extends Kind>(sets: readonly S[]): S[] => sets.filter((s) => !s.warmUp && isTimedSet(s));
/** The sets of one session that say its result: of the same kind as the last one (the measure may have changed halfway). */
export const mainSets = <S extends Kind>(sets: readonly S[]): S[] => {
  const last = workSets(sets).at(-1);
  return last && isTimedSet(last) ? timedSets(sets) : repSets(sets);
};

/** Whether this person measures the exercise in time: their own choice, else the default of the exercise. */
export const measuredInTime = (exercise: { id: string; timed?: boolean | null }, own: Readonly<Record<string, boolean>> | null | undefined): boolean => own?.[exercise.id] ?? exercise.timed ?? false;

/** The catalogue with `timed` as this person has it; an exercise that stays as it was keeps its identity. */
export const withOwnMeasure = <E extends { id: string; timed?: boolean | null }>(exercises: E[], own: Readonly<Record<string, boolean>> | null | undefined): E[] =>
  own && exercises.some((e) => measuredInTime(e, own) !== (e.timed ?? false)) ? exercises.map((e) => (measuredInTime(e, own) === (e.timed ?? false) ? e : { ...e, timed: !e.timed })) : exercises;

/** "0:45", with a weight "30 kg · 0:45". */
export const timeText = (set: { seconds: number; weight: number | string }, unit: WeightUnit = "kg"): string =>
  Number(set.weight) > 0 ? `${weightText(set.weight, unit)} · ${formatRest(set.seconds)}` : formatRest(set.seconds);

export interface TimeResult {
  seconds: number;
  weight: number;
}

export const timeResult = (set: AnySet): TimeResult => ({ seconds: set.durationSeconds ?? 0, weight: Number(set.weight) || 0 });

/** The longer time wins; with equal times the heavier one. */
export const beatsTime = (a: TimeResult, b: TimeResult): boolean => a.seconds > b.seconds || (a.seconds === b.seconds && a.weight > b.weight);

/** The best timed set, null without any. */
export function longestSet(sets: readonly AnySet[]): TimeResult | null {
  let best: TimeResult | null = null;
  for (const s of timedSets(sets)) {
    const r = timeResult(s);
    if (!best || beatsTime(r, best)) best = r;
  }
  return best;
}

interface TimedWorkout {
  id: string;
  status: string;
  workoutDate: string;
  createdAt?: string;
  items: ReadonlyArray<{ exerciseId: string; sets: readonly AnySet[] }>;
}

export interface TimedStats {
  best: TimeResult;
  /** The longest set of the newest workout. */
  last: TimeResult;
  workouts: number;
  /** The longest set of each workout, oldest first, for the chart. */
  points: { workoutId: string; workoutDate: string; value: number }[];
}

/** Timed results of every exercise, from the finished workouts on the device. */
export function timedStats(workouts: readonly TimedWorkout[]): Map<string, TimedStats> {
  const time = (iso: string | undefined) => (iso ? Date.parse(iso) : 0);
  const done = workouts
    .filter((w) => w.status === "COMPLETED")
    .sort((a, b) => time(a.workoutDate) - time(b.workoutDate) || time(a.createdAt) - time(b.createdAt) || (a.id < b.id ? -1 : 1));
  const stats = new Map<string, TimedStats>();
  for (const w of done) {
    for (const exerciseId of new Set(w.items.map((i) => i.exerciseId))) {
      const top = longestSet(w.items.filter((i) => i.exerciseId === exerciseId).flatMap((i) => i.sets));
      if (!top) continue;
      const s = stats.get(exerciseId);
      stats.set(exerciseId, {
        best: s && !beatsTime(top, s.best) ? s.best : top,
        last: top,
        workouts: (s?.workouts ?? 0) + 1,
        points: [...(s?.points ?? []), { workoutId: w.id, workoutDate: w.workoutDate, value: top.seconds }],
      });
    }
  }
  return stats;
}

/** What to reach in timed set number `n` (from 1): the same set of the last workout, else its last one; null the first time. */
export const timeGoal = (previous: readonly { seconds: number }[] | undefined, n: number): number | null => previous?.[n - 1]?.seconds ?? previous?.[previous.length - 1]?.seconds ?? null;

/** The results to show for an exercise: its times when it is measured in time or has nothing else; else none, so the repetitions show. */
export const shownTimes = (times: TimedStats | undefined, timed: boolean | undefined, hasReps: boolean): TimedStats | undefined => (timed || !hasReps ? times : undefined);

/** The time in the place of `exerciseResult`: the last one and the record. */
export const timedResult = (t: TimedStats, unit: WeightUnit = "kg"): { last: string; record: string | null; isRecord: boolean } => ({
  last: timeText(t.last, unit),
  record: `rekord ${timeText(t.best, unit)}`,
  isRecord: !beatsTime(t.best, t.last),
});
