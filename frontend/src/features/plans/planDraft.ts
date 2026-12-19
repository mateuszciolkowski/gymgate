import type { Exercise, WorkoutPlan } from "@/types";
import { canLinkWithNext, linkWithNext, normalizeSupersets, unlinkSuperset } from "@/utils/superset";

export const MAX_PLAN_EXERCISES = 50;
export const MAX_PLAN_ALTERNATIVES = 2;

export interface PlanExerciseItem {
  exerciseId: string;
  name: string;
  muscleGroups: string[];
  /** Exercises that may replace this one in a workout (#295), max 2; may hold ids of deleted exercises. */
  alternativeExerciseIds?: string[];
  /** Superset (#341): the two neighbours of a pair share a group id; null or missing = none. */
  supersetGroup?: string | null;
}

/** Unsaved state of the plan form — kept above the form so it survives leaving the screen. */
export interface PlanDraft {
  name: string;
  shortName: string;
  isPublic: boolean;
  isGlobal: boolean;
  items: PlanExerciseItem[];
}

export const EMPTY_PLAN_DRAFT: PlanDraft = {
  name: "",
  shortName: "",
  isPublic: false,
  isGlobal: false,
  items: [],
};

export function draftFromPlan(plan: WorkoutPlan | null | undefined): PlanDraft {
  if (!plan) return EMPTY_PLAN_DRAFT;
  return {
    name: plan.name,
    shortName: plan.shortName ?? "",
    isPublic: plan.isPublic,
    isGlobal: plan.creatorUserId === null,
    items: plan.items
      .slice()
      .sort((a, b) => a.orderInPlan - b.orderInPlan)
      .map((item) => ({
        exerciseId: item.exerciseId,
        name: item.exercise.name,
        muscleGroups: item.exercise.muscleGroups,
        alternativeExerciseIds: item.alternativeExerciseIds ?? [],
        supersetGroup: item.supersetGroup ?? null,
      })),
  };
}

/** Adds an alternative to a plan exercise; ignores the exercise itself, duplicates and more than 2 (#295). */
export function addAlternative(items: PlanExerciseItem[], exerciseId: string, alternativeId: string): PlanExerciseItem[] {
  return items.map((i) => {
    const alts = i.alternativeExerciseIds ?? [];
    if (i.exerciseId !== exerciseId || alternativeId === exerciseId || alts.includes(alternativeId) || alts.length >= MAX_PLAN_ALTERNATIVES) return i;
    return { ...i, alternativeExerciseIds: [...alts, alternativeId] };
  });
}

export function removeAlternative(items: PlanExerciseItem[], exerciseId: string, alternativeId: string): PlanExerciseItem[] {
  return items.map((i) =>
    i.exerciseId === exerciseId ? { ...i, alternativeExerciseIds: (i.alternativeExerciseIds ?? []).filter((id) => id !== alternativeId) } : i,
  );
}

/** The `alternatives` map of the plan save payload: every plan exercise, ids of unknown (deleted) exercises dropped. */
export function alternativesPayload(items: PlanExerciseItem[], isKnown: (exerciseId: string) => boolean): Record<string, string[]> {
  return Object.fromEntries(items.map((i) => [i.exerciseId, (i.alternativeExerciseIds ?? []).filter(isKnown)]));
}

/** The `supersetGroups` map of the plan save payload: only exercises in a valid pair, after a reorder that split one dropped it (#341). */
export function supersetGroupsPayload(items: PlanExerciseItem[]): Record<string, string> {
  const groups = normalizeSupersets(items.map((i) => i.supersetGroup ?? null));
  return Object.fromEntries(items.flatMap((i, n) => (groups[n] ? [[i.exerciseId, groups[n]]] : [])));
}

/** Drops the pairs a reorder or a removal split: only neighbours stay paired (#341). */
export function normalizePlanItems(items: PlanExerciseItem[]): PlanExerciseItem[] {
  const groups = normalizeSupersets(items.map((i) => i.supersetGroup ?? null));
  if (items.every((i, n) => (i.supersetGroup ?? null) === groups[n])) return items;
  return items.map((i, n) => ({ ...i, supersetGroup: groups[n] ?? null }));
}

/** Whether the exercise at `index` can be linked with the next one (#341). */
export const canLinkPlanItem = (items: PlanExerciseItem[], index: number): boolean => canLinkWithNext(items, index);

/** Links the exercise with the next one under `group` (#341); items stay as they are when not allowed. */
export function linkPlanItem(items: PlanExerciseItem[], index: number, group: string): PlanExerciseItem[] {
  if (!canLinkWithNext(items, index)) return items;
  const groups = linkWithNext(items.map((i) => i.supersetGroup ?? null), index, group);
  return items.map((i, n) => ({ ...i, supersetGroup: groups[n] ?? null }));
}

/** Unlinks the pair the exercise at `index` belongs to (#341). */
export function unlinkPlanItem(items: PlanExerciseItem[], index: number): PlanExerciseItem[] {
  const groups = unlinkSuperset(items.map((i) => i.supersetGroup ?? null), index);
  return items.map((i, n) => ({ ...i, supersetGroup: groups[n] ?? null }));
}

/** Appends an exercise; ignores duplicates (backend has a unique [planId, exerciseId]) and the 50-item cap. */
export function appendExercise(
  draft: PlanDraft,
  exercise: Pick<Exercise, "id" | "name" | "muscleGroups">,
): PlanDraft {
  if (draft.items.length >= MAX_PLAN_EXERCISES) return draft;
  if (draft.items.some((i) => i.exerciseId === exercise.id)) return draft;
  return {
    ...draft,
    items: [
      ...draft.items,
      { exerciseId: exercise.id, name: exercise.name, muscleGroups: exercise.muscleGroups },
    ],
  };
}

/** The plan form's five checks in order (same rule and Polish texts as the app's `planDraftError`). Null = OK. `creatorOf` gives an exercise's creator (null = built-in). */
export function planDraftError(
  draft: Pick<PlanDraft, "name" | "isPublic" | "isGlobal" | "items">,
  creatorOf: (exerciseId: string) => string | null | undefined,
): string | null {
  const name = draft.name.trim();
  if (name.length < 3) return "Nazwa planu musi mieć co najmniej 3 znaki";
  if (name.length > 100) return "Nazwa planu może mieć maksymalnie 100 znaków";
  if (draft.items.length === 0) return "Dodaj co najmniej 1 ćwiczenie";
  if (draft.items.length > MAX_PLAN_EXERCISES) return `Plan może zawierać maksymalnie ${MAX_PLAN_EXERCISES} ćwiczeń`;
  const privateOne = (draft.isPublic || draft.isGlobal) && draft.items.some((i) => {
    const creator = creatorOf(i.exerciseId);
    return creator !== null && creator !== undefined && creator !== "1";
  });
  return privateOne ? "Plan publiczny lub globalny nie może zawierać prywatnych ćwiczeń" : null;
}
