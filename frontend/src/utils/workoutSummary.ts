import { MUSCLE_GROUPS } from "@/constants/muscleGroups";

interface SummarySet {
  weight: string;
  repetitions: number;
}
interface SummaryItem {
  exerciseId: string;
  orderInWorkout: number;
  exercise: { name: string; muscleGroups: string[] };
  sets: SummarySet[];
}

export interface ExerciseSummary {
  exerciseId: string;
  name: string;
  sets: number;
  reps: number;
  volume: number;
  /** Best set = highest weight, ties by reps; null when the exercise has no sets. */
  bestWeight: number | null;
  bestReps: number | null;
}

export interface WorkoutSummary {
  durationSeconds: number;
  exercises: ExerciseSummary[];
  /** Sets per muscle group, most trained first (ties keep the MUSCLE_GROUPS order). */
  muscleGroups: Array<{ value: string; label: string; sets: number }>;
  totals: { exercises: number; sets: number; reps: number; volume: number };
  /** Records and change vs last time per exercise id, set by the screen from history (summaryRecords). */
  comparisons?: Record<string, ExerciseComparison>;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Summary shown after finishing a workout (shared parity fixture `workoutSummary.json`). */
export function computeWorkoutSummary(items: SummaryItem[], durationSeconds: number): WorkoutSummary {
  const ordered = [...items].sort((a, b) => a.orderInWorkout - b.orderInWorkout);
  const groupSets = new Map<string, number>();
  const exercises: ExerciseSummary[] = ordered.map((item) => {
    let reps = 0;
    let volume = 0;
    let bestWeight: number | null = null;
    let bestReps: number | null = null;
    for (const s of item.sets) {
      const weight = Number(s.weight) || 0;
      reps += s.repetitions;
      volume += weight * s.repetitions;
      if (bestWeight === null || weight > bestWeight || (weight === bestWeight && s.repetitions > (bestReps ?? 0))) {
        bestWeight = weight;
        bestReps = s.repetitions;
      }
    }
    if (item.sets.length > 0) {
      for (const g of new Set(item.exercise.muscleGroups)) groupSets.set(g, (groupSets.get(g) ?? 0) + item.sets.length);
    }
    return { exerciseId: item.exerciseId, name: item.exercise.name, sets: item.sets.length, reps, volume: round2(volume), bestWeight, bestReps };
  });

  const rank = (value: string) => {
    const i = MUSCLE_GROUPS.findIndex((g) => g.value === value);
    return i === -1 ? MUSCLE_GROUPS.length : i;
  };
  const muscleGroups = [...groupSets.entries()]
    .map(([value, sets]) => ({ value, label: MUSCLE_GROUPS.find((g) => g.value === value)?.label ?? value, sets }))
    .sort((a, b) => b.sets - a.sets || rank(a.value) - rank(b.value));

  return {
    durationSeconds,
    exercises,
    muscleGroups,
    totals: {
      exercises: exercises.length,
      sets: exercises.reduce((n, e) => n + e.sets, 0),
      reps: exercises.reduce((n, e) => n + e.reps, 0),
      volume: round2(exercises.reduce((n, e) => n + e.volume, 0)),
    },
  };
}

/** Praise lines on top of the workout summary (#225); the order is part of the parity fixture `summaryCheer.json`. */
export const SUMMARY_CHEERS = [
  "Super robota!",
  "Mocny trening!",
  "Tak trzymaj!",
  "Świetna sesja!",
  "Robota zrobiona!",
  "Forma rośnie!",
  "Brawo, to był dobry trening!",
  "Kolejny krok do celu!",
] as const;

/** Praise line for a finished workout, or null when it has no sets. Picked from the totals so it is stable across renders and clients. */
export function summaryCheer(totals: { sets: number; reps: number }): string | null {
  if (totals.sets === 0) return null;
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
  /** Whole % change of volume (reps for bodyweight) against the last time; null without one. */
  change: number | null;
}

/** Records and "vs last time" for the summary (#203), from finished workouts on the device (fixture `summaryRecords.json`). */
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
    let last: { volume: number; reps: number } | null = null;
    for (const w of history) {
      for (const item of w.items) {
        if (item.exerciseId !== e.exerciseId || item.sets.length === 0) continue;
        let volume = 0;
        let reps = 0;
        for (const s of item.sets) {
          const weight = Number(s.weight) || 0;
          volume += weight * s.repetitions;
          reps += s.repetitions;
          if (!best || weight > best.weight || (weight === best.weight && s.repetitions > best.reps)) best = { weight, reps: s.repetitions };
        }
        last ??= { volume, reps };
      }
    }
    const record = !!best && (e.bestWeight > best.weight || (e.bestWeight === best.weight && (e.bestReps ?? 0) > best.reps));
    const pct = (now: number, before: number) => Math.round(((now - before) / before) * 100);
    const change = !last ? null : last.volume > 0 ? pct(e.volume, last.volume) : e.volume === 0 && last.reps > 0 ? pct(e.reps, last.reps) : null;
    result[e.exerciseId] = { record, change };
  }
  return result;
}
