interface PlanLike {
  items: Array<{ exerciseId: string; orderInPlan: number; alternativeExerciseIds?: readonly string[] | null }>;
}

/** A plan exercise counts as added when it or one of its alternatives is in the workout (#295). */
export function isPlanItemAdded(item: { exerciseId: string; alternativeExerciseIds?: readonly string[] | null }, added: ReadonlySet<string>): boolean {
  return added.has(item.exerciseId) || (item.alternativeExerciseIds ?? []).some((id) => added.has(id));
}

/** Next plan exercise to suggest: plan order, minus exercises already in the workout (or an alternative) or skipped. */
export function nextFromPlan(
  plan: PlanLike | null | undefined,
  addedExerciseIds: Iterable<string>,
  skippedExerciseIds: Iterable<string>,
): { exerciseId: string; orderInPlan: number } | null {
  if (!plan) return null;
  const added = new Set(addedExerciseIds);
  const skipped = new Set(skippedExerciseIds);
  return [...plan.items].sort((a, b) => a.orderInPlan - b.orderInPlan).find((i) => !isPlanItemAdded(i, added) && !skipped.has(i.exerciseId)) ?? null;
}

/** Remaining count (0 = "Plan completed" indicator). */
export function remainingFromPlan(
  plan: PlanLike | null | undefined,
  addedExerciseIds: Iterable<string>,
  skippedExerciseIds: Iterable<string>,
): number {
  if (!plan) return 0;
  const added = new Set(addedExerciseIds);
  const skipped = new Set(skippedExerciseIds);
  return plan.items.filter((i) => !isPlanItemAdded(i, added) && !skipped.has(i.exerciseId)).length;
}

/** Ids of the plan exercises still to add, in plan order: what "Dodaj wszystkie" adds (skipped ones are left out). */
export function remainingPlanExerciseIds(
  plan: PlanLike | null | undefined,
  addedExerciseIds: Iterable<string>,
  skippedExerciseIds: Iterable<string>,
): string[] {
  if (!plan) return [];
  const added = new Set(addedExerciseIds);
  const skipped = new Set(skippedExerciseIds);
  return [...plan.items]
    .sort((a, b) => a.orderInPlan - b.orderInPlan)
    .filter((i) => !isPlanItemAdded(i, added) && !skipped.has(i.exerciseId))
    .map((i) => i.exerciseId);
}

export type PlanItemState = "added" | "next" | "skipped" | "todo";

/** Every plan exercise in plan order with its state in the workout (plan checklist sheet). */
export function planChecklist<T extends { exerciseId: string; orderInPlan: number; alternativeExerciseIds?: readonly string[] | null }>(
  plan: { items: T[] } | null | undefined,
  addedExerciseIds: Iterable<string>,
  skippedExerciseIds: Iterable<string>,
): Array<T & { state: PlanItemState }> {
  if (!plan) return [];
  const added = new Set(addedExerciseIds);
  const skipped = new Set(skippedExerciseIds);
  const next = nextFromPlan(plan, added, skipped)?.exerciseId;
  return [...plan.items]
    .sort((a, b) => a.orderInPlan - b.orderInPlan)
    .map((i) => ({ ...i, state: isPlanItemAdded(i, added) ? "added" : i.exerciseId === next ? "next" : skipped.has(i.exerciseId) ? "skipped" : "todo" }));
}

/** "Dodaj wszystkie" is offered once, on the empty workout at the start: nothing added yet, at least 2 plan exercises left, not completed (#383, #384; app `canAddAllFromPlan`). */
export function canAddAllFromPlan(itemCount: number, remaining: number, isCompleted: boolean): boolean {
  return !isCompleted && itemCount === 0 && remaining > 1;
}

/** The plan exercise whose place `exerciseId` takes (itself or as an alternative); null outside the plan. What "Pomiń ćwiczenie" skips (#653). */
export function planSlotOf(plan: PlanLike | null | undefined, exerciseId: string): string | null {
  const items = plan?.items ?? [];
  return (items.find((i) => i.exerciseId === exerciseId) ?? items.find((i) => i.alternativeExerciseIds?.includes(exerciseId)))?.exerciseId ?? null;
}
