import { exerciseTargetSets, isCompound, type ProgressionSettings } from "./progression";
import { bodyParts, exerciseMuscles, exercisePrimaryMuscles } from "./muscles";

/**
 * What a plan adds up to, for the computer planner (ADR 095): sets per body part, on how many days it is trained.
 * A plan holds no sets, so the user's planned sets of each exercise (#304) count. Time: planTime.ts. Sources: docs/research/plan-building.md.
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
