import { formatNumber } from "./numberFormat";
import { isPlanItemAdded } from "./planChecklist";
import { plural } from "./plural";
import { liftedKg } from "./liftedKg";
import { muscleLoad, type MuscleLoad } from "./muscleLoad";

interface SummarySet {
  weight: string;
  repetitions: number;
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
  /** Best set = highest weight, ties by reps; null when the exercise has no sets. */
  bestWeight: number | null;
  bestReps: number | null;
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

/** Summary shown after finishing a workout (shared parity fixture `workoutSummary.json`). */
export function computeWorkoutSummary(items: SummaryItem[], durationSeconds: number): WorkoutSummary {
  const ordered = [...items].sort((a, b) => a.orderInWorkout - b.orderInWorkout);
  const exercises: ExerciseSummary[] = ordered.map((item) => {
    let reps = 0;
    let bestWeight: number | null = null;
    let bestReps: number | null = null;
    for (const s of item.sets) {
      const weight = Number(s.weight) || 0;
      reps += s.repetitions;
      if (bestWeight === null || weight > bestWeight || (weight === bestWeight && s.repetitions > (bestReps ?? 0))) {
        bestWeight = weight;
        bestReps = s.repetitions;
      }
    }
    return { exerciseId: item.exerciseId, name: item.exercise.name, sets: item.sets.length, reps, bestWeight, bestReps };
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
  items: ReadonlyArray<{ exerciseId: string; sets: readonly unknown[] }>,
): PlanResult | null {
  if (!plan || plan.items.length === 0) return null;
  const trained = new Set(items.filter((i) => i.sets.length > 0).map((i) => i.exerciseId));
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
    let best: { weight: number; reps: number } | null = null;
    for (const w of history) {
      for (const item of w.items) {
        if (item.exerciseId !== e.exerciseId || item.sets.length === 0) continue;
        for (const s of item.sets) {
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
}

/** "62,5 kg × 3"; a bodyweight exercise shows the added load ("+10 kg × 8") or just the reps ("12 powt."). */
export function recordText(r: WorkoutRecord, bodyweight = false): string {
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
  const best = new Map<string, { weight: number; reps: number }>();
  const beats = (a: { weight: number; reps: number }, b: { weight: number; reps: number }) => a.weight > b.weight || (a.weight === b.weight && a.reps > b.reps);
  const records = new Map<string, WorkoutRecord[]>();
  const done = workouts.filter((w) => w.status === "COMPLETED").sort((a, b) => Date.parse(a.workoutDate) - Date.parse(b.workoutDate));
  for (const w of done) {
    const today = new Map<string, { weight: number; reps: number }>();
    for (const item of w.items)
      for (const s of item.sets) {
        const set = { weight: Number(s.weight) || 0, reps: s.repetitions };
        const top = today.get(item.exerciseId);
        if (!top || beats(set, top)) today.set(item.exerciseId, set);
      }
    const beaten: WorkoutRecord[] = [];
    for (const [id, set] of today) {
      const before = best.get(id);
      if (before && beats(set, before)) beaten.push({ exerciseId: id, ...set });
      if (!before || beats(set, before)) best.set(id, set);
    }
    if (beaten.length > 0) records.set(w.id, beaten);
  }
  return records;
}
