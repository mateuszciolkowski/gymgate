import type { WorkoutPlan } from "@/types/workout";

export type PlanItemState = "added" | "next" | "skipped" | "todo";

type PlanItemLike = { exerciseId: string; orderInPlan: number; alternativeExerciseIds?: readonly string[] | null };
type PlanItems = { items: PlanItemLike[] };

/** A plan exercise counts as added when it or one of its alternatives is in the workout (#295; app `isPlanItemAdded`). */
export function isPlanItemAdded(item: { exerciseId: string; alternativeExerciseIds?: readonly string[] | null }, added: ReadonlySet<string>): boolean {
  return added.has(item.exerciseId) || (item.alternativeExerciseIds ?? []).some((id) => added.has(id));
}

/** Next plan exercise to suggest: plan order, minus exercises already in the workout (or an alternative) or skipped (same rule as the app's `nextFromPlan`). */
export function nextFromPlan<T extends PlanItemLike>(
  plan: { items: T[] } | null | undefined,
  addedExerciseIds: Iterable<string>,
  skippedExerciseIds: Iterable<string>,
): T | null {
  if (!plan) return null;
  const added = new Set(addedExerciseIds);
  const skipped = new Set(skippedExerciseIds);
  return [...plan.items].sort((a, b) => a.orderInPlan - b.orderInPlan).find((i) => !isPlanItemAdded(i, added) && !skipped.has(i.exerciseId)) ?? null;
}

/** Plan exercises still to do (0 = plan completed; same rule as the app's `remainingFromPlan`). */
export function remainingFromPlan(plan: PlanItems | null | undefined, addedExerciseIds: Iterable<string>, skippedExerciseIds: Iterable<string>): number {
  if (!plan) return 0;
  const added = new Set(addedExerciseIds);
  const skipped = new Set(skippedExerciseIds);
  return plan.items.filter((i) => !isPlanItemAdded(i, added) && !skipped.has(i.exerciseId)).length;
}

/** Ids of the plan exercises still to add, in plan order: what "Dodaj wszystkie" adds (skipped ones are left out; same rule as the app's `remainingPlanExerciseIds`). */
export function remainingPlanExerciseIds(plan: PlanItems | null | undefined, addedExerciseIds: Iterable<string>, skippedExerciseIds: Iterable<string>): string[] {
  if (!plan) return [];
  const added = new Set(addedExerciseIds);
  const skipped = new Set(skippedExerciseIds);
  return [...plan.items].sort((a, b) => a.orderInPlan - b.orderInPlan).filter((i) => !isPlanItemAdded(i, added) && !skipped.has(i.exerciseId)).map((i) => i.exerciseId);
}

/** "Dodaj wszystkie" is offered once, on the empty workout at the start: nothing added yet, at least 2 plan exercises left, not completed (#383, #384; app `canAddAllFromPlan`). */
export function canAddAllFromPlan(itemCount: number, remaining: number, isCompleted: boolean): boolean {
  return !isCompleted && itemCount === 0 && remaining > 1;
}

/** Every plan exercise in plan order with its state in the workout (same rule as the app's `planChecklist`). */
export function planChecklist(plan: WorkoutPlan | undefined, addedExerciseIds: string[], skippedExerciseIds: string[]) {
  if (!plan) return [];
  const added = new Set(addedExerciseIds);
  const skipped = new Set(skippedExerciseIds);
  const next = nextFromPlan(plan, added, skipped)?.exerciseId;
  return [...plan.items].sort((a, b) => a.orderInPlan - b.orderInPlan).map((i) => ({
    ...i,
    state: (isPlanItemAdded(i, added) ? "added" : i.exerciseId === next ? "next" : skipped.has(i.exerciseId) ? "skipped" : "todo") as PlanItemState,
  }));
}

/** The plan exercise whose place `exerciseId` takes (itself or as an alternative); null outside the plan. What "Pomiń ćwiczenie" skips (#653). */
export function planSlotOf(plan: PlanItems | null | undefined, exerciseId: string): string | null {
  const items = plan?.items ?? [];
  return (items.find((i) => i.exerciseId === exerciseId) ?? items.find((i) => i.alternativeExerciseIds?.includes(exerciseId)))?.exerciseId ?? null;
}
