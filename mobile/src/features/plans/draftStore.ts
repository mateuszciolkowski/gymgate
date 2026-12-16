import { useSyncExternalStore } from "react";
import { EMPTY_PLAN_DRAFT, appendExercise, draftFromPlan, type PlanDraft } from "@/domain/planDraft";
import type { Exercise, WorkoutPlan } from "@/domain/types";

/**
 * The unsaved plan form (PWA: `planDraft` state in AuthenticatedApp). Lives outside the screen so it survives the trip to
 * the exercise picker and "Nowe ćwiczenie". `key` is the edited plan id or "new"; a draft of another plan is never reused.
 */
let current: { key: string; draft: PlanDraft } | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const getDraft = (key: string): PlanDraft | null => (current?.key === key ? current.draft : null);
export const clearDraft = (): void => {
  current = null;
  emit();
};
export function setDraft(key: string, draft: PlanDraft): void {
  current = { key, draft };
  emit();
}
/** Applies `change` to the draft of `key`, if there is one. */
export function updateDraft(key: string, change: (d: PlanDraft) => PlanDraft): void {
  if (current?.key === key) setDraft(key, change(current.draft));
}

/** The draft of `key` (call `ensureDraft` first). */
export function usePlanDraft(key: string): PlanDraft {
  const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
  return useSyncExternalStore(subscribe, () => getDraft(key)) ?? EMPTY_PLAN_DRAFT;
}

/** Stores `initial()` as the draft of `key` unless the form already has one (e.g. coming back from the picker). */
export function ensureDraft(key: string, initial: () => PlanDraft): void {
  if (!getDraft(key)) setDraft(key, initial());
}

/** Adds an exercise to the form draft (the picker and "Nowe ćwiczenie" return their result this way). */
export function appendToDraft(key: string, exercise: Pick<Exercise, "id" | "name" | "muscleGroups">): void {
  updateDraft(key, (d) => appendExercise(d, exercise));
}

export const MAX_ALTERNATIVES = 2;

/** `draftFromPlan` plus each exercise's known alternatives (#295). */
export function draftWithAlternatives(plan: WorkoutPlan | null | undefined): PlanDraft {
  const draft = draftFromPlan(plan);
  const byExercise = new Map(plan?.items.map((i) => [i.exerciseId, i.alternatives ?? []]));
  return { ...draft, items: draft.items.map((i) => ({ ...i, alternatives: byExercise.get(i.exerciseId) ?? [] })) };
}

/** Adds `alternative` to the plan exercise `exerciseId`: never the exercise itself, no duplicates, at most 2. */
export function addAlternativeToDraft(key: string, exerciseId: string, alternative: Pick<Exercise, "id" | "name">): void {
  updateDraft(key, (d) => ({
    ...d,
    items: d.items.map((i) => {
      const alts = i.alternatives ?? [];
      if (i.exerciseId !== exerciseId || alternative.id === exerciseId) return i;
      if (alts.length >= MAX_ALTERNATIVES || alts.some((a) => a.id === alternative.id)) return i;
      return { ...i, alternatives: [...alts, { id: alternative.id, name: alternative.name }] };
    }),
  }));
}

export function removeAlternativeFromDraft(key: string, exerciseId: string, alternativeId: string): void {
  updateDraft(key, (d) => ({
    ...d,
    items: d.items.map((i) =>
      i.exerciseId === exerciseId ? { ...i, alternatives: (i.alternatives ?? []).filter((a) => a.id !== alternativeId) } : i,
    ),
  }));
}

/** The full `alternatives` map of the draft (every exercise, empty lists clear), as plan.create / plan.update take it. */
export const draftAlternatives = (draft: PlanDraft): Record<string, string[]> =>
  Object.fromEntries(draft.items.map((i) => [i.exerciseId, (i.alternatives ?? []).map((a) => a.id)]));
