/**
 * Weekly charts of the Statistics screen (#343): tonnage per week and sets per primary muscle group. The app has
 * the same module in `mobile/src/domain/weeklyCharts.ts`; both run `shared/parity/weeklyCharts.json`.
 *
 * Weeks are ISO Monday-Sunday in the device's local zone (like the streak). Tonnage is the sum of weight x reps of
 * the COMPLETED workouts, the same rule as the "Objętość" summary stat and the CSV export; a bodyweight exercise
 * adds only its logged extra load (ADR 039 keeps the set weight as the added load). Muscles: each set counts once
 * for every primary group of its exercise (ADR 017), secondary groups are left out.
 */
import { MUSCLE_GROUPS } from "@/constants/muscleGroups";
import { primaryMuscles } from "./primaryMuscles";
import { localDayNumber, weekIndex } from "./weeklyStreak";

export const VOLUME_WEEKS = 12;
export const MUSCLE_WEEKS = 4;

interface ChartWorkout {
  status: string;
  workoutDate: string;
  items: ReadonlyArray<{
    exercise: { muscleGroups: readonly string[]; primaryMuscleGroups?: readonly string[] | null };
    sets: ReadonlyArray<{ weight: string | number; repetitions: number }>;
  }>;
}

export interface WeekVolume {
  /** Monday of the week, YYYY-MM-DD. */
  start: string;
  /** Tonnage in kg. */
  kg: number;
}

const DAY_MS = 86_400_000;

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
  return { current, found };
}

/** Tonnage per week, `weeks` entries ending with the current week; weeks without a workout are 0. */
export function weeklyVolume(workouts: readonly ChartWorkout[], now: Date, timeZone?: string, weeks = VOLUME_WEEKS): WeekVolume[] {
  const { current, found } = inWeeks(workouts, now, timeZone, weeks);
  const kg = new Map<number, number>();
  for (const { week, workout } of found)
    for (const item of workout.items)
      for (const s of item.sets) kg.set(week, (kg.get(week) ?? 0) + (Number(s.weight) || 0) * s.repetitions);
  return Array.from({ length: weeks }, (_, i) => {
    const week = current - weeks + 1 + i;
    return { start: new Date((week * 7 - 3) * DAY_MS).toISOString().slice(0, 10), kg: kg.get(week) ?? 0 };
  });
}

export interface MuscleFrequency {
  value: string;
  label: string;
  sets: number;
}

/** Sets per primary muscle group over the last `weeks` weeks, most first (ties keep the MUSCLE_GROUPS order). */
export function weeklyMuscleSets(workouts: readonly ChartWorkout[], now: Date, timeZone?: string, weeks = MUSCLE_WEEKS): MuscleFrequency[] {
  const sets = new Map<string, number>();
  for (const { workout } of inWeeks(workouts, now, timeZone, weeks).found)
    for (const { exercise, sets: done } of workout.items)
      for (const g of primaryMuscles(exercise)) sets.set(g, (sets.get(g) ?? 0) + done.length);
  const rank = (value: string) => {
    const i = MUSCLE_GROUPS.findIndex((g) => g.value === value);
    return i === -1 ? MUSCLE_GROUPS.length : i;
  };
  return [...sets]
    .filter(([, n]) => n > 0)
    .map(([value, n]) => ({ value, label: MUSCLE_GROUPS.find((g) => g.value === value)?.label ?? value, sets: n }))
    .sort((a, b) => b.sets - a.sets || rank(a.value) - rank(b.value));
}

/** Tonnage as text: whole kg under a tonne, tonnes with one decimal from 1000 kg. */
export function formatTonnage(kg: number): string {
  return kg >= 1000 ? `${(kg / 1000).toFixed(1).replace(".", ",")} t` : `${Math.round(kg)} kg`;
}

/** "11.05" for the Monday `start` (YYYY-MM-DD) of a week. */
export function weekStartLabel(start: string): string {
  const [, month, day] = start.split("-");
  return `${day}.${month}`;
}
