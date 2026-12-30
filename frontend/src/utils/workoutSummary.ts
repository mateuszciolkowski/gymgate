import { formatNumber } from "./numberFormat";
import { isPlanItemAdded } from "./planChecklist";
import { plural } from "./plural";
import { liftedKg } from "./liftedKg";
import { beatsTime, longestSet, mainSets, repSets, timeText, timedSets, timeResult, workSets } from "./timedSets";
import { formatRest } from "./restTimer";
import { shownSet, type ShownSet } from "./sessionTimeline";
import { weightText } from "./weightUnit";
import { muscleLoad, type MuscleLoad } from "./muscleLoad";

interface SummarySet {
  weight: string;
  repetitions: number;
  durationSeconds?: number | null;
  warmUp?: boolean | null;
}
interface SummaryItem {
  exerciseId: string;
  orderInWorkout: number;
  exercise: { name: string; muscleGroups: string[]; primaryMuscleGroups?: string[] | null };
  sets: SummarySet[];
}

export interface ExerciseSummary {
  exerciseId: string;
  name: string;
  sets: number;
  reps: number;
  /** Every working set: "80 kg × 8, 8 · 85 kg × 6" (ADR 160). */
  line: string;
  /** Best set = highest weight, ties by reps; null when the exercise has no sets. */
  bestWeight: number | null;
  bestReps: number | null;
  /** The longest set of a timed exercise (ADR 128), with its weight in `bestWeight`. */
  bestSeconds?: number;
}

export interface WorkoutSummary {
  durationSeconds: number;
  exercises: ExerciseSummary[];
  /** Sets per muscle for the body map (#147). */
  muscles: MuscleLoad;
  totals: { exercises: number; sets: number; reps: number };
  /** Weight × reps of the whole workout (ADR 119). */
  lifted: number;
  /** Set by the screen for a workout from a plan. */
  plan?: PlanResult | null;
  /** Records per exercise id, set by the screen from history (summaryRecords). */
  comparisons?: Record<string, ExerciseComparison>;
}

/** "80 kg × 8, 8 · 85 kg × 6", "10, 9 powt.", "1:00, 0:45": every set, the weight said once (ADR 160). */
function setsLine(sets: readonly ShownSet[]): string {
  const runs: ShownSet[][] = [];
  for (const s of sets) {
    const last = runs.at(-1)?.[0];
    if (last && last.weight === s.weight && (last.seconds === undefined) === (s.seconds === undefined)) runs.at(-1)!.push(s);
    else runs.push([s]);
  }
  return runs
    .map((run) => {
      const { weight, seconds } = run[0]!;
      const values = run.map((s) => (s.seconds !== undefined ? formatRest(s.seconds) : s.reps)).join(", ");
      return weight > 0 ? `${weightText(weight, "kg")} × ${values}` : seconds !== undefined ? values : `${values} powt.`;
    })
    .join(" · ");
}

/** Summary shown after finishing a workout (shared parity fixture `workoutSummary.json`). */
export function computeWorkoutSummary(items: SummaryItem[], durationSeconds: number): WorkoutSummary {
  const ordered = [...items].sort((a, b) => a.orderInWorkout - b.orderInWorkout);
  const exercises: ExerciseSummary[] = ordered.map((item) => {
    let reps = 0;
    let bestWeight: number | null = null;
    let bestReps: number | null = null;
    const main = mainSets(item.sets);
    const work = workSets(item.sets);
    const line = setsLine(work.map(shownSet));
    const time = longestSet(main);
    if (time) return { exerciseId: item.exerciseId, name: item.exercise.name, sets: work.length, reps: 0, line, bestWeight: time.weight, bestReps: 0, bestSeconds: time.seconds };
    for (const s of main) {
      const weight = Number(s.weight) || 0;
      reps += s.repetitions;
      if (bestWeight === null || weight > bestWeight || (weight === bestWeight && s.repetitions > (bestReps ?? 0))) {
        bestWeight = weight;
        bestReps = s.repetitions;
      }
    }
    return { exerciseId: item.exerciseId, name: item.exercise.name, sets: work.length, reps, line, bestWeight, bestReps };
  });

  return {
    durationSeconds,
    exercises,
    muscles: muscleLoad(items),
    lifted: liftedKg(items),
    totals: {
      exercises: exercises.length,
      sets: exercises.reduce((n, e) => n + e.sets, 0),
      reps: exercises.reduce((n, e) => n + e.reps, 0),
    },
  };
}

/** Praise lines on top of the workout summary (#225); the order is part of the parity fixture `summaryCheer.json`. */
export const SUMMARY_CHEERS = [
  "Super robota!",
  "Mocny trening!",
  "Tak trzymaj!",
  "Świetny trening!",
  "Robota zrobiona!",
  "Forma rośnie!",
  "Brawo, to był dobry trening!",
  "Kolejny krok do celu!",
] as const;

export interface PlanResult {
  done: number;
  total: number;
}

/** Exercises of the plan with at least one set; an alternative counts for its exercise (#295). Null without a plan (#475). */
export function planResult(
  plan: { items: ReadonlyArray<{ exerciseId: string; alternativeExerciseIds?: readonly string[] | null }> } | null | undefined,
  items: ReadonlyArray<{ exerciseId: string; sets: readonly { warmUp?: boolean | null }[] }>,
): PlanResult | null {
  if (!plan || plan.items.length === 0) return null;
  const trained = new Set(items.filter((i) => workSets(i.sets).length > 0).map((i) => i.exerciseId));
  return { done: plan.items.filter((i) => isPlanItemAdded(i, trained)).length, total: plan.items.length };
}

/** "1 z 7 ćwiczeń z planu". */
export const planResultText = ({ done, total }: PlanResult): string => `${done} z ${total} ${total === 1 ? "ćwiczenia" : "ćwiczeń"} z planu`;

/**
 * Praise line for a finished workout, or null when it has no sets. Picked from the totals so it is stable across renders
 * and clients. Under half of the plan big praise would sound false, so it says what is true without blaming (#475).
 */
export function summaryCheer(totals: { sets: number; reps: number }, plan: PlanResult | null = null): string | null {
  if (totals.sets === 0) return null;
  if (plan && plan.done * 2 < plan.total) return "Krótszy trening też się liczy!";
  return SUMMARY_CHEERS[(totals.sets + totals.reps) % SUMMARY_CHEERS.length] ?? null;
}

interface HistoryWorkout {
  id: string;
  status: string;
  workoutDate: string;
  items: Array<{ exerciseId: string; sets: SummarySet[] }>;
}

export interface ExerciseComparison {
  /** Best set beats every earlier set of the exercise (weight, then reps). */
  record: boolean;
}

/** Records and for the summary (#203), from finished workouts on the device (fixture `summaryRecords.json`). */
export function summaryRecords(
  exercises: ExerciseSummary[],
  workouts: HistoryWorkout[],
  excludeWorkoutId: string,
): Record<string, ExerciseComparison> {
  const history = workouts
    .filter((w) => w.status === "COMPLETED" && w.id !== excludeWorkoutId)
    .sort((a, b) => new Date(b.workoutDate).getTime() - new Date(a.workoutDate).getTime());
  const result: Record<string, ExerciseComparison> = {};
  for (const e of exercises) {
    if (e.sets === 0 || e.bestWeight === null) continue;
    if (e.bestSeconds !== undefined) {
      const before = longestSet(history.flatMap((w) => w.items.filter((i) => i.exerciseId === e.exerciseId).flatMap((i) => i.sets)));
      result[e.exerciseId] = { record: !!before && beatsTime({ seconds: e.bestSeconds, weight: e.bestWeight }, before) };
      continue;
    }
    let best: { weight: number; reps: number } | null = null;
    for (const w of history) {
      for (const item of w.items) {
        if (item.exerciseId !== e.exerciseId || item.sets.length === 0) continue;
        for (const s of repSets(item.sets)) {
          const weight = Number(s.weight) || 0;
          if (!best || weight > best.weight || (weight === best.weight && s.repetitions > best.reps)) best = { weight, reps: s.repetitions };
        }
      }
    }
    const record = !!best && (e.bestWeight > best.weight || (e.bestWeight === best.weight && (e.bestReps ?? 0) > best.reps));
    result[e.exerciseId] = { record };
  }
  return result;
}

export interface WorkoutRecord {
  exerciseId: string;
  weight: number;
  reps: number;
  /** The longest time of a timed exercise (ADR 128). */
  seconds?: number;
}

/** "62,5 kg × 3"; a bodyweight exercise shows the added load ("+10 kg × 8") or just the reps ("12 powt."); a timed set its time ("0:45", "30 kg · 0:45"). */
export function recordText(r: WorkoutRecord, bodyweight = false): string {
  if (r.seconds !== undefined) return `${bodyweight && r.weight > 0 ? "+" : ""}${timeText({ seconds: r.seconds, weight: r.weight })}`;
  if (r.weight <= 0) return `${r.reps} powt.`;
  return `${bodyweight ? "+" : ""}${formatNumber(r.weight)} kg × ${r.reps}`;
}

/** "Rekord: Wyciskanie", "3 rekordy: Wyciskanie, Wiosłowanie, Plank": the one line about records on the history list (#501, #576). */
export function recordsLine(records: readonly WorkoutRecord[], items: ReadonlyArray<{ exerciseId: string; exercise: { name: string } }>): string {
  const names = records.flatMap((r) => items.find((i) => i.exerciseId === r.exerciseId)?.exercise.name ?? []);
  const n = records.length;
  return `${n === 1 ? "Rekord" : `${n} ${plural(n, "rekord", "rekordy", "rekordów")}`}: ${names.join(", ")}`;
}

/**
 * Records of each finished workout (ADR 093, #501): the exercises whose best set beat every earlier workout, by the rule
 * of `summaryRecords`, with that set, in workout order. Workouts without a record are left out.
 */
export function workoutRecords(workouts: readonly HistoryWorkout[]): Map<string, WorkoutRecord[]> {
  type Best = { weight: number; reps: number; seconds?: number };
  // Weights and times are two separate lists of bests, so one never beats the other (ADR 128).
  const best = { reps: new Map<string, Best>(), time: new Map<string, Best>() };
  const beats = (a: Best, b: Best) =>
    a.seconds !== undefined && b.seconds !== undefined ? beatsTime({ seconds: a.seconds, weight: a.weight }, { seconds: b.seconds, weight: b.weight }) : a.weight > b.weight || (a.weight === b.weight && a.reps > b.reps);
  const records = new Map<string, WorkoutRecord[]>();
  const done = workouts.filter((w) => w.status === "COMPLETED").sort((a, b) => Date.parse(a.workoutDate) - Date.parse(b.workoutDate));
  for (const w of done) {
    const beaten: WorkoutRecord[] = [];
    for (const kind of ["reps", "time"] as const) {
      const today = new Map<string, Best>();
      for (const item of w.items)
        for (const s of kind === "time" ? timedSets(item.sets) : repSets(item.sets)) {
          const set = kind === "time" ? { ...timeResult(s), reps: 0 } : { weight: Number(s.weight) || 0, reps: s.repetitions };
          const top = today.get(item.exerciseId);
          if (!top || beats(set, top)) today.set(item.exerciseId, set);
        }
      for (const [id, set] of today) {
        const before = best[kind].get(id);
        if (before && beats(set, before)) beaten.push({ exerciseId: id, ...set });
        if (!before || beats(set, before)) best[kind].set(id, set);
      }
    }
    const place = (r: WorkoutRecord) => w.items.findIndex((i) => i.exerciseId === r.exerciseId);
    if (beaten.length > 0) records.set(w.id, beaten.sort((a, b) => place(a) - place(b)));
  }
  return records;
}

/**
 * The place of the set that is a record in a workout still in progress, or -1 (#613): the exercise's best set so far, when
 * it beats every finished workout by the rule of `workoutRecords` (fixture `recordSet.json`). Only one set carries it.
 */
export function recordSetIndex(exerciseId: string, sets: readonly SummarySet[], workouts: readonly HistoryWorkout[]): number {
  if (sets.length === 0) return -1;
  const now = { id: "", status: "COMPLETED", workoutDate: "9999-12-31T00:00:00Z", items: [{ exerciseId, sets: [...sets] }] };
  const earlier = workouts.filter((w) => w.items.some((i) => i.exerciseId === exerciseId));
  const record = workoutRecords([...earlier, now]).get("")?.[0];
  if (!record) return -1;
  const { seconds } = record;
  if (seconds !== undefined) return sets.findIndex((s) => !s.warmUp && s.durationSeconds === seconds && (Number(s.weight) || 0) === record.weight);
  return sets.findIndex((s) => !s.warmUp && !s.durationSeconds && (Number(s.weight) || 0) === record.weight && s.repetitions === record.reps);
}
