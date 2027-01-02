import { randomUUID } from "expo-crypto";
import { useSyncExternalStore } from "react";
import { linkWithPartner, moveSupersetBlock, normalizeSupersets, unlinkSuperset } from "@/domain/superset";
import { EMPTY_PLAN_DRAFT, appendExercise, draftFromPlan, type PlanDraft, type PlanExerciseItem } from "@/domain/planDraft";
import type { Exercise, WorkoutPlan } from "@/domain/types";

/**
 * The unsaved plan form (PWA: `planDraft` state in AuthenticatedApp). Lives outside the screen so it survives the trip to
 * the exercise picker and "Nowe ćwiczenie". `key` is the edited plan id or "new"; a draft of another plan is never reused.
 */
let current: { key: string; draft: PlanDraft; base: WorkoutPlan | null } | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const getDraft = (key: string): PlanDraft | null => (current?.key === key ? current.draft : null);
/** The saved plan the draft of `key` started from (ADR 182); null for a new plan. */
export const getDraftBase = (key: string): WorkoutPlan | null => (current?.key === key ? current.base : null);
export const clearDraft = (): void => {
  current = null;
  emit();
};
export function setDraft(key: string, draft: PlanDraft, base: WorkoutPlan | null = getDraftBase(key)): void {
  current = { key, draft, base };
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
export function ensureDraft(key: string, initial: () => PlanDraft, base: WorkoutPlan | null = null): void {
  if (!getDraft(key)) setDraft(key, initial(), base);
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
export function addAlternative(items: PlanExerciseItem[], exerciseId: string, alternative: Pick<Exercise, "id" | "name">): PlanExerciseItem[] {
  return items.map((i) => {
    const alts = i.alternatives ?? [];
    if (i.exerciseId !== exerciseId || alternative.id === exerciseId) return i;
    if (alts.length >= MAX_ALTERNATIVES || alts.some((a) => a.id === alternative.id)) return i;
    return { ...i, alternatives: [...alts, { id: alternative.id, name: alternative.name }] };
  });
}

export function addAlternativeToDraft(key: string, exerciseId: string, alternative: Pick<Exercise, "id" | "name">): void {
  updateDraft(key, (d) => ({ ...d, items: addAlternative(d.items, exerciseId, alternative) }));
}

export const removeAlternative = (items: PlanExerciseItem[], exerciseId: string, alternativeId: string): PlanExerciseItem[] =>
  items.map((i) => (i.exerciseId === exerciseId ? { ...i, alternatives: (i.alternatives ?? []).filter((a) => a.id !== alternativeId) } : i));

type WithItems = Pick<PlanDraft, "items">;

/** The full `alternatives` map of the draft (every exercise, empty lists clear), as plan.create / plan.update take it. */
export const draftAlternatives = (draft: WithItems): Record<string, string[]> =>
  Object.fromEntries(draft.items.map((i) => [i.exerciseId, (i.alternatives ?? []).map((a) => a.id)]));

const withGroups = (items: PlanExerciseItem[], groups: Array<string | null>): PlanExerciseItem[] =>
  items.map((i, n) => ({ ...i, supersetGroup: groups[n] ?? null }));

/** Superset groups in display order, only valid pairs (two neighbours, nobody else with the group). */
const groupsOf = (items: PlanExerciseItem[]): Array<string | null> => normalizeSupersets(items.map((i) => i.supersetGroup));
export const draftGroups = (draft: WithItems): Array<string | null> => groupsOf(draft.items);

/** Removes the exercise; a pair it was in is gone, so the editor never shows a split one. */
export function removeItem(items: PlanExerciseItem[], exerciseId: string): PlanExerciseItem[] {
  const rest = items.filter((i) => i.exerciseId !== exerciseId);
  return withGroups(rest, groupsOf(rest));
}

/** Pairs the exercise at `index` with the one at `partner`; the partner moves right after it (ADR 051). */
export function linkItems(items: PlanExerciseItem[], index: number, partner: number): PlanExerciseItem[] {
  const res = linkWithPartner(groupsOf(items), index, partner, randomUUID());
  return withGroups(res.order.map((n) => items[n]!), res.groups);
}

/** Drags the row `from` onto the row `to`; a pair moves as one block (ADR 051). */
export function moveItem(items: PlanExerciseItem[], from: number, to: number): PlanExerciseItem[] {
  const moved = moveSupersetBlock(groupsOf(items), from, to).map((n) => items[n]!);
  return withGroups(moved, groupsOf(moved));
}

/** Unlinks the pair the exercise at `index` belongs to (#341). */
export const unlinkItems = (items: PlanExerciseItem[], index: number): PlanExerciseItem[] => withGroups(items, unlinkSuperset(groupsOf(items), index));

/** The `supersetGroups` map of the draft (non-null entries of valid pairs only), as plan.create / plan.update take it; `{}` clears. */
export const draftSupersetGroups = (draft: WithItems): Record<string, string> =>
  Object.fromEntries(draftGroups(draft).flatMap((g, n) => (g ? [[draft.items[n]!.exerciseId, g]] : [])));
