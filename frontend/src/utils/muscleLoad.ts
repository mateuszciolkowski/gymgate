import { MUSCLE_GROUPS } from "@/constants/muscleGroups";
import { primaryMuscles } from "./primaryMuscles";
import { workSets } from "./timedSets";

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

/** The muscles each part of the drawing stands for when it is tapped (ADR 170). */
export const DRAWN_MUSCLES: Record<string, readonly string[]> = {
  chest: ["UPPER_CHEST", "CHEST", "LOWER_CHEST"],
  deltoids: ["FRONT_DELTS", "SIDE_DELTS", "REAR_DELTS"],
  "upper-back": ["LATS", "MIDDLE_BACK"],
  trapezius: ["TRAPS"],
  "lower-back": ["LOWER_BACK"],
  biceps: ["BICEPS_LONG", "BICEPS_SHORT", "BRACHIALIS"],
  triceps: ["TRICEPS_LONG", "TRICEPS_LATERAL", "TRICEPS_MEDIAL"],
  forearm: ["BRACHIORADIALIS", "WRIST_FLEXORS", "WRIST_EXTENSORS"],
  abs: ["ABS", "HIP_FLEXORS"],
  obliques: ["OBLIQUES"],
  gluteal: ["GLUTES", "GLUTE_MEDIUS"],
  quadriceps: ["QUADS"],
  hamstring: ["HAMSTRINGS"],
  adductors: ["ADDUCTORS"],
  calves: ["GASTROCNEMIUS", "SOLEUS"],
  tibialis: ["TIBIALIS"],
  neck: ["NECK"],
};

/** A tap on the drawing: all muscles of that place on, or off when all are on. */
export function toggleDrawn(picked: readonly string[], slug: string): string[] {
  const muscles = DRAWN_MUSCLES[slug] ?? [];
  const rest = picked.filter((m) => !muscles.includes(m));
  return muscles.every((m) => picked.includes(m)) ? rest : [...rest, ...muscles];
}

export const isDrawnPicked = (picked: readonly string[], slug: string): boolean =>
  picked.includes("FULL_BODY") || !!DRAWN_MUSCLES[slug]?.some((m) => picked.includes(m));

/** A muscle of a picked part: the first tap leaves only it, the next ones add and take away; without any the whole part is back (ADR 170). */
export function narrowMuscle(picked: readonly string[], partMuscles: readonly string[], muscle: string): string[] {
  const rest = picked.filter((m) => !partMuscles.includes(m));
  const own = partMuscles.filter((m) => picked.includes(m));
  if (own.length === partMuscles.length) return [...rest, muscle];
  const next = partMuscles.filter((m) => (m === muscle ? !own.includes(m) : own.includes(m)));
  return [...rest, ...(next.length ? next : partMuscles)];
}

interface LoadItem {
  exercise: { muscleGroups: readonly string[]; primaryMuscleGroups?: readonly string[] | null };
  sets: readonly { warmUp?: boolean | null }[];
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
  for (const { exercise, sets: all } of items) {
    const sets = workSets(all);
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

/** Opacity of the accent colour on a part: under half of `full`, under `full`, and from `full` sets (6 in one workout). */
export function loadOpacity(sets: number, full = 6): number {
  if (sets <= 0) return 0;
  return sets < full / 2 ? 0.4 : sets < full ? 0.7 : 1;
}

/** Exercises on a part that give the full tint in a plan: a secondary part, one exercise and two or more look different. */
export const PLAN_FULL = 2;

/** Load of a plan in the form (#151). A plan has no sets, so each exercise counts as one. */
export function planMuscleLoad(
  items: ReadonlyArray<{ exerciseId: string; muscleGroups: readonly string[] }>,
  exercises: ReadonlyArray<LoadItem["exercise"] & { id: string }>,
): MuscleLoad {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  return muscleLoad(items.map((i) => ({ exercise: byId.get(i.exerciseId) ?? i, sets: [{}] })));
}

/** Periods of the map in the statistics (#239). `full`: sets that give the full tint, about 10 a week. */
export const MUSCLE_PERIODS = [
  { days: 7, label: "7 dni", full: 10 },
  { days: 30, label: "30 dni", full: 40 },
] as const;

/** Load of the completed workouts from the last `days` days (#239). */
export function recentMuscleLoad(
  workouts: ReadonlyArray<{ status: string; workoutDate: string; items: readonly LoadItem[] }>,
  now: Date,
  days: number,
): MuscleLoad {
  const since = now.getTime() - days * 86_400_000;
  return muscleLoad(workouts.filter((w) => w.status === "COMPLETED" && new Date(w.workoutDate).getTime() >= since).flatMap((w) => w.items));
}

/** Body drawing shown in the muscle map, picked in the training settings and kept on the device (#147). */
export type BodyGender = "male" | "female";
export const BODY_GENDER_STORAGE_KEY = "gymgate-body-gender";
export const BODY_GENDERS: Array<{ value: BodyGender; label: string }> = [
  { value: "male", label: "Mężczyzna" },
  { value: "female", label: "Kobieta" },
];

export const parseBodyGender = (raw: string | null): BodyGender => (raw === "female" ? "female" : "male");

export const bodyGenderLabel = (gender: BodyGender): string => BODY_GENDERS.find((g) => g.value === gender)!.label;
