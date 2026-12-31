import type { Exercise, WorkoutPlan } from "@/types";
import { BODY_PARTS, bodyParts, exercisePrimaryMuscles, muscleLabel, musclesOfPart, toLegacy } from "@/utils/muscles";
import { resolvePrimary } from "@/utils/primaryMuscles";

/** A body part in the muscle picker: all of its muscles picked, some or none (ADR 029). */
export function partState(picked: readonly string[], part: string): "all" | "some" | "none" {
  const n = musclesOfPart(part).filter((m) => picked.includes(m)).length;
  return n === 0 ? "none" : n === musclesOfPart(part).length ? "all" : "some";
}

/** Tapping a body part picks all of its muscles, or drops them when all are picked; order of picking kept. */
export function togglePart(picked: readonly string[], part: string): string[] {
  const muscles = musclesOfPart(part);
  return partState(picked, part) === "all"
    ? picked.filter((m) => !muscles.includes(m))
    : [...picked, ...muscles.filter((m) => !picked.includes(m))];
}

export const toggleMuscle = (picked: readonly string[], m: string): string[] =>
  picked.includes(m) ? picked.filter((x) => x !== m) : [...picked, m];

/** Set muscle filters, one per body part: "Klatka", "Barki: Przód barków", "Barki · 2" (ADR 170). */
export function partFilters(picked: readonly string[]): { part: string; label: string }[] {
  return BODY_PARTS.flatMap(({ value, label }) => {
    const all = musclesOfPart(value);
    const own = all.filter((m) => picked.includes(m));
    if (own.length === 0) return [];
    return [{ part: value, label: own.length === all.length ? label : own.length === 1 ? `${label}: ${muscleLabel(own[0]!)}` : `${label} · ${own.length}` }];
  });
}

/** Main body parts of a plan's exercises (the full exercise when known, else the plan row's own groups), at most `max`. */
export function planParts(plan: WorkoutPlan, exercisesById: ReadonlyMap<string, Exercise>, max = 3): string[] {
  return [...new Set(plan.items.flatMap((i) => mainParts(exercisesById.get(i.exerciseId) ?? i.exercise)))].slice(0, max);
}

type Owned = { id: string; familyId?: string | null; creator?: { id: string } | null };

/** Built-in exercises (no creator or the system user "1") and the user's own ones. */
export function visibleTo(ex: Owned, userId: string | undefined): boolean {
  const creatorId = ex.creator?.id;
  return userId == null || creatorId == null || creatorId === "1" || String(creatorId) === String(userId);
}

/** Other versions of an exercise: same non-null familyId, visible to the user, itself excluded. */
export function familyVersions<T extends Owned>(all: readonly T[], exercise: Owned | undefined, userId: string | undefined): T[] {
  const family = exercise?.familyId;
  if (!family) return [];
  return all.filter((e) => e.familyId === family && e.id !== exercise.id && visibleTo(e, userId));
}

/** Body parts of an exercise's main muscles: the tags on cards ("Nogi", "Pośladki"). */
export const mainParts = (ex: Parameters<typeof exercisePrimaryMuscles>[0]): string[] => bodyParts(exercisePrimaryMuscles(ex));

/** What the exercise form saves: the detailed fields and the legacy ones servers before ADR 029 need. */
export function musclePayload(muscles: string[], primary: readonly string[], equipment: string | null) {
  const primaryMuscles = resolvePrimary(muscles, primary);
  return { muscles, primaryMuscles, equipment, muscleGroups: toLegacy(muscles), primaryMuscleGroups: toLegacy(primaryMuscles) };
}
