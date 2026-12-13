import { MUSCLE_GROUPS } from "@/constants/muscleGroups";
import { primaryMuscles } from "./primaryMuscles";

/**
 * Sets per muscle for the body map (#147). The app has the same module in `mobile/src/domain/muscleLoad.ts`;
 * both are checked by `shared/parity/muscleLoad.json`.
 */

/** Parts of the body drawing that show each muscle group. Hip flexors are deep, so they only appear in the list. */
const PARTS: Record<string, readonly string[]> = {
  CHEST: ["chest"],
  BACK: ["upper-back"],
  SHOULDERS: ["deltoids"],
  BICEPS: ["biceps"],
  TRICEPS: ["triceps"],
  FOREARMS: ["forearm"],
  ABS: ["abs"],
  OBLIQUES: ["obliques"],
  LOWER_BACK: ["lower-back"],
  QUADS: ["quadriceps"],
  HAMSTRINGS: ["hamstring"],
  GLUTES: ["gluteal"],
  CALVES: ["calves"],
  ADDUCTORS: ["adductors"],
  TRAPS: ["trapezius"],
  LATS: ["upper-back"],
  MIDDLE_BACK: ["upper-back"],
  NECK: ["neck"],
};
const ALL_PARTS = [...new Set(Object.values(PARTS).flat())];

interface LoadItem {
  exercise: { muscleGroups: readonly string[]; primaryMuscleGroups?: readonly string[] | null };
  sets: readonly unknown[];
}

export interface MuscleLoad {
  /** Sets per group, most first (ties keep the MUSCLE_GROUPS order): 1 for a primary group, 0.5 for a secondary one (ADR 017). */
  groups: Array<{ value: string; label: string; sets: number }>;
  /** Sets per part of the drawing; an exercise counts once per part, with its highest weight. */
  parts: Record<string, number>;
}

export function muscleLoad(items: readonly LoadItem[]): MuscleLoad {
  const groups = new Map<string, number>();
  const parts: Record<string, number> = {};
  for (const { exercise, sets } of items) {
    if (sets.length === 0) continue;
    const primary = primaryMuscles(exercise);
    const own = new Map<string, number>();
    for (const g of new Set(exercise.muscleGroups)) {
      const weight = primary.includes(g) ? 1 : 0.5;
      groups.set(g, (groups.get(g) ?? 0) + weight * sets.length);
      for (const p of g === "FULL_BODY" ? ALL_PARTS : (PARTS[g] ?? [])) own.set(p, Math.max(own.get(p) ?? 0, weight));
    }
    for (const [p, weight] of own) parts[p] = (parts[p] ?? 0) + weight * sets.length;
  }
  const rank = (value: string) => {
    const i = MUSCLE_GROUPS.findIndex((g) => g.value === value);
    return i === -1 ? MUSCLE_GROUPS.length : i;
  };
  return {
    groups: [...groups]
      .map(([value, sets]) => ({ value, label: MUSCLE_GROUPS.find((g) => g.value === value)?.label ?? value, sets }))
      .sort((a, b) => b.sets - a.sets || rank(a.value) - rank(b.value)),
    parts,
  };
}

/** Opacity of the accent colour on a part: under 3 sets, under 6, and 6 or more in one workout. */
export function loadOpacity(sets: number): number {
  if (sets <= 0) return 0;
  return sets < 3 ? 0.4 : sets < 6 ? 0.7 : 1;
}

/** Body drawing shown in the muscle map, picked in the training settings and kept on the device (#147). */
export type BodyGender = "male" | "female";
export const BODY_GENDER_STORAGE_KEY = "gymgate-body-gender";
export const BODY_GENDERS: Array<{ value: BodyGender; label: string }> = [
  { value: "male", label: "Mężczyzna" },
  { value: "female", label: "Kobieta" },
];

export const parseBodyGender = (raw: string | null): BodyGender => (raw === "female" ? "female" : "male");

export const bodyGenderLabel = (gender: BodyGender): string => BODY_GENDERS.find((g) => g.value === gender)!.label.toLowerCase();
