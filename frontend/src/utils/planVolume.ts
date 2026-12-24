import type { Workout } from "@/types";
import { exerciseTargetSets, isCompound, type ProgressionSettings } from "./progression";
import { bodyParts, exerciseMuscles, exercisePrimaryMuscles } from "./muscles";

/**
 * What a plan adds up to, for the computer planner (ADR 095): sets per body part, on how many days it is trained and how
 * long a day takes. A plan holds no sets, so the user's planned sets of each exercise (#304) count. Sources:
 * docs/research/plan-building.md.
 */
export interface PlannedExercise {
  id: string;
  muscleGroups: readonly string[];
  primaryMuscleGroups?: readonly string[] | null;
  muscles?: readonly string[] | null;
  primaryMuscles?: readonly string[] | null;
  compound?: boolean | null;
}

type Targets = Pick<ProgressionSettings, "defaultSets" | "sets">;

export interface PartVolume {
  part: string;
  /** One round of the plan; an exercise that only helps the part counts as half. */
  sets: number;
  /** Days with an exercise that trains the part directly. */
  days: number;
}

/** Shown even with no set, so a missing part is seen. The rest only when the plan trains them. */
const ALWAYS = ["CHEST", "BACK", "SHOULDERS", "LEGS", "GLUTES", "BICEPS", "TRICEPS", "CALVES", "ABS"];
const SOMETIMES = ["FOREARMS", "NECK", "FULL_BODY"];

export const plannedSets = (exercises: readonly { id: string }[], targets: Targets): number =>
  exercises.reduce((sum, e) => sum + exerciseTargetSets(e.id, targets).sets, 0);

/** Sets per body part over the days of a plan. */
export function planVolume(days: readonly (readonly PlannedExercise[])[], targets: Targets): PartVolume[] {
  const sets = new Map<string, number>();
  const trainedOn = new Map<string, number>();
  for (const day of days) {
    const direct = new Set<string>();
    for (const e of day) {
      const n = exerciseTargetSets(e.id, targets).sets;
      const main = new Set(bodyParts(exercisePrimaryMuscles(e)));
      for (const part of new Set([...main, ...bodyParts(exerciseMuscles(e))])) {
        sets.set(part, (sets.get(part) ?? 0) + (main.has(part) ? n : n / 2));
        if (main.has(part)) direct.add(part);
      }
    }
    for (const part of direct) trainedOn.set(part, (trainedOn.get(part) ?? 0) + 1);
  }
  return [...ALWAYS, ...SOMETIMES.filter((p) => sets.has(p))].map((part) => ({ part, sets: sets.get(part) ?? 0, days: trainedOn.get(part) ?? 0 }));
}

const DEFAULT_SET_SECONDS = 180;
/** Sessions the pace is read from. */
const PACE_SESSIONS = 20;

/** Seconds one set takes this user, rest included: the median of their last workouts; 3 minutes until there are three. */
export function secondsPerSet(workouts: readonly Pick<Workout, "status" | "workoutDate" | "durationSeconds" | "items">[]): number {
  const paces = workouts
    .filter((w) => w.status === "COMPLETED" && (w.durationSeconds ?? 0) > 0)
    .sort((a, b) => b.workoutDate.localeCompare(a.workoutDate))
    .slice(0, PACE_SESSIONS)
    .map((w) => ({ seconds: w.durationSeconds!, sets: w.items.reduce((n, i) => n + i.sets.length, 0) }))
    // A workout with a few sets, or one left open for hours, says nothing about the pace.
    .filter((w) => w.sets >= 5 && w.seconds / w.sets >= 45 && w.seconds / w.sets <= 480)
    .map((w) => w.seconds / w.sets)
    .sort((a, b) => a - b);
  return paces.length < 3 ? DEFAULT_SET_SECONDS : paces[Math.floor(paces.length / 2)]!;
}

/** Minutes of a day, to 5: more would pretend to know better than it does. */
export const dayMinutes = (sets: number, perSet: number): number => (sets === 0 ? 0 : Math.max(5, Math.round((sets * perSet) / 300) * 5));

/** The first multi-joint exercise standing after a single-joint one for the same main part, with that one; null = none. */
export function lateCompound<T extends PlannedExercise>(day: readonly T[]): { compound: T; after: T } | null {
  const compound = (e: T) => e.compound ?? isCompound(e.muscleGroups);
  const parts = (e: T) => bodyParts(exercisePrimaryMuscles(e));
  for (const [i, e] of day.entries()) {
    if (!compound(e)) continue;
    const after = day.slice(0, i).find((b) => !compound(b) && parts(b).some((p) => parts(e).includes(p)));
    if (after) return { compound: e, after };
  }
  return null;
}
