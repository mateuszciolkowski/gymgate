/** Workouts and plans on the device that use the exercise: deleting it cascades into them (app: exerciseDeleteImpact). */
export function exerciseDeleteImpact(
  exerciseId: string,
  workouts: ReadonlyArray<{ items: ReadonlyArray<{ exerciseId: string }> }>,
  plans: ReadonlyArray<{ items: ReadonlyArray<{ exerciseId: string }> }>,
): { workouts: number; plans: number } {
  const uses = (row: { items: ReadonlyArray<{ exerciseId: string }> }) => row.items.some((i) => i.exerciseId === exerciseId);
  return { workouts: workouts.filter(uses).length, plans: plans.filter(uses).length };
}

/** Confirm text plus what the cascade takes with it; same text as the app's ExerciseFormScreen deleteMessage (D-10). */
export function deleteMessage(name: string, impact: { workouts: number; plans: number }): string {
  const base = `Czy na pewno chcesz usunąć ćwiczenie "${name}"?`;
  if (impact.workouts + impact.plans === 0) return base;
  return `${base}\n\nZniknie też z historii: treningi: ${impact.workouts}, plany: ${impact.plans}.`;
}
