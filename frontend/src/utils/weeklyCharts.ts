/**
 * Weekly chart of the Statistics screen (#343): sets per primary muscle group over the last 4 weeks. The app has
 * the same module in `mobile/src/domain/weeklyCharts.ts`; both run `shared/parity/weeklyCharts.json`.
 *
 * Weeks are ISO Monday-Sunday in the device's local zone (like the streak). Only COMPLETED workouts count; each set
 * counts once for every primary group of its exercise (ADR 017), secondary groups are left out. There is no
 * "kg lifted" total anywhere in the app (owner decision).
 */
import { MUSCLE_GROUPS } from "@/constants/muscleGroups";
import { primaryMuscles } from "./primaryMuscles";
import { workSets } from "./timedSets";
import { localDayNumber, weekIndex } from "./weeklyStreak";

export const MUSCLE_WEEKS = 4;

interface ChartWorkout {
  status: string;
  workoutDate: string;
  items: ReadonlyArray<{
    exercise: { muscleGroups: readonly string[]; primaryMuscleGroups?: readonly string[] | null };
    sets: ReadonlyArray<{ weight: string | number; repetitions: number; warmUp?: boolean | null }>;
  }>;
}

/** COMPLETED workouts of the last `weeks` weeks (the current one included) with the index of their week, oldest week first. */
function inWeeks(workouts: readonly ChartWorkout[], now: Date, timeZone: string | undefined, weeks: number) {
  const current = weekIndex(localDayNumber(now, timeZone));
  const found: Array<{ week: number; workout: ChartWorkout }> = [];
  for (const workout of workouts) {
    if (workout.status !== "COMPLETED") continue;
    const date = new Date(workout.workoutDate);
    if (Number.isNaN(date.getTime())) continue;
    const week = weekIndex(localDayNumber(date, timeZone));
    if (week <= current && week > current - weeks) found.push({ week, workout });
  }
  return { found };
}

export interface MuscleFrequency {
  value: string;
  label: string;
  sets: number;
}

/** Sets without warm-ups per primary muscle group over the last `weeks` weeks, most first (ties keep the MUSCLE_GROUPS order). */
export function weeklyMuscleSets(workouts: readonly ChartWorkout[], now: Date, timeZone?: string, weeks = MUSCLE_WEEKS): MuscleFrequency[] {
  const sets = new Map<string, number>();
  for (const { workout } of inWeeks(workouts, now, timeZone, weeks).found)
    for (const { exercise, sets: done } of workout.items)
      for (const g of primaryMuscles(exercise)) sets.set(g, (sets.get(g) ?? 0) + workSets(done).length);
  const rank = (value: string) => {
    const i = MUSCLE_GROUPS.findIndex((g) => g.value === value);
    return i === -1 ? MUSCLE_GROUPS.length : i;
  };
  return [...sets]
    .filter(([, n]) => n > 0)
    .map(([value, n]) => ({ value, label: MUSCLE_GROUPS.find((g) => g.value === value)?.label ?? value, sets: n }))
    .sort((a, b) => b.sets - a.sets || rank(a.value) - rank(b.value));
}
