import { sessionText } from "@/domain/progressTip";
import { exerciseStats } from "@/domain/stats";
import { bodyweightRecord, sessionSeries, type SessionPoint } from "@/domain/strengthMetrics";
import type { Workout } from "@/domain/types";
import { isTimedSet, repSets, timedStats, timeText, workSets } from "@/domain/timedSets";
import { weightText, type WeightUnit } from "@/domain/weightUnit";

/** A trainee's exercises for the coach (PWA trainedExercises). */
export interface TrainedExercise {
  id: string;
  name: string;
  /** The coach never gets the body weight, so these have no estimated 1RM. */
  bodyweight: boolean;
  /** Done for time the last time (ADR 128); the coach does not get the person's own choice, the sets say it. */
  timed: boolean;
}

/** Exercises with at least one set, the most recently trained first (`workouts` come newest first). */
export function trainedExercises(workouts: Workout[]): TrainedExercise[] {
  const found = new Map<string, TrainedExercise>();
  for (const { exercise, sets: all } of workouts.flatMap((w) => w.items)) {
    const sets = workSets(all);
    if (sets.length > 0 && !found.has(exercise.id)) found.set(exercise.id, { id: exercise.id, name: exercise.name, bodyweight: exercise.equipment === "BODYWEIGHT", timed: isTimedSet(sets[sets.length - 1]!) });
  }
  return [...found.values()];
}

export function recordText(workouts: Workout[], { id, bodyweight, timed }: TrainedExercise, unit: WeightUnit = "kg"): string {
  const times = timed && timedStats(workouts).get(id);
  if (times) return timeText(times.best, unit);
  const stats = exerciseStats(workouts, id);
  if (bodyweight || !Number(stats?.maxWeight)) {
    const best = bodyweightRecord(workouts, id);
    return !best ? "brak" : best.weight > 0 ? `+${weightText(best.weight, unit)} × ${best.reps}` : `${best.reps} powt.`;
  }
  return `${weightText(stats!.maxWeight, unit)} × ${stats!.maxWeightReps}`;
}

/** Most repetitions in one set per workout, oldest first: the chart of a bodyweight exercise done without added load. */
export function repsSeries(workouts: Workout[], exerciseId: string): SessionPoint[] {
  const byId = new Map(workouts.map((w) => [w.id, w]));
  return sessionSeries(workouts, exerciseId, "weight").map((p) => ({
    ...p,
    value: Math.max(...byId.get(p.workoutId)!.items.filter((i) => i.exerciseId === exerciseId).flatMap((i) => repSets(i.sets).map((s) => s.repetitions))),
  }));
}

/** "60 kg × 8, 8, 8" of the newest workout with the exercise, for the coach who suggests the next one; null for a timed one. */
export function lastText(workouts: Workout[], { id, timed }: TrainedExercise): string | null {
  if (timed) return null;
  for (const w of workouts) {
    const sets = w.items.filter((i) => i.exerciseId === id).flatMap((i) => repSets(i.sets));
    if (sets.length) return sessionText(sets.map((s) => ({ setNumber: s.setNumber, weight: String(s.weight), repetitions: s.repetitions })), "kg", 2.5);
  }
  return null;
}
