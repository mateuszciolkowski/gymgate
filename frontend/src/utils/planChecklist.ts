import type { WorkoutPlan } from "@/types/workout";

export type PlanItemState = "added" | "next" | "skipped" | "todo";

type PlanItems = { items: Array<{ exerciseId: string; orderInPlan: number }> };

/** Next plan exercise to suggest: plan order, minus exercises already in the workout or skipped (same rule as the app's `nextFromPlan`). */
export function nextFromPlan<T extends { exerciseId: string; orderInPlan: number }>(
  plan: { items: T[] } | null | undefined,
  addedExerciseIds: Iterable<string>,
  skippedExerciseIds: Iterable<string>,
): T | null {
  if (!plan) return null;
  const done = new Set([...addedExerciseIds, ...skippedExerciseIds]);
  return [...plan.items].sort((a, b) => a.orderInPlan - b.orderInPlan).find((i) => !done.has(i.exerciseId)) ?? null;
}

/** Plan exercises still to do (0 = plan completed; same rule as the app's `remainingFromPlan`). */
export function remainingFromPlan(plan: PlanItems | null | undefined, addedExerciseIds: Iterable<string>, skippedExerciseIds: Iterable<string>): number {
  if (!plan) return 0;
  const done = new Set([...addedExerciseIds, ...skippedExerciseIds]);
  return plan.items.filter((i) => !done.has(i.exerciseId)).length;
}

/** Every plan exercise in plan order with its state in the workout (same rule as the app's `planChecklist`). */
export function planChecklist(plan: WorkoutPlan | undefined, addedExerciseIds: string[], skippedExerciseIds: string[]) {
  if (!plan) return [];
  const added = new Set(addedExerciseIds);
  const skipped = new Set(skippedExerciseIds);
  const next = nextFromPlan(plan, added, skipped)?.exerciseId;
  return [...plan.items].sort((a, b) => a.orderInPlan - b.orderInPlan).map((i) => ({
    ...i,
    state: (added.has(i.exerciseId) ? "added" : i.exerciseId === next ? "next" : skipped.has(i.exerciseId) ? "skipped" : "todo") as PlanItemState,
  }));
}
