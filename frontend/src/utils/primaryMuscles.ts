/** The requested groups (else the current ones) still in `groups`, no duplicates, or the first group (ADR 017, server rule). */
export function resolvePrimary(groups: readonly string[], requested?: readonly string[], current?: readonly string[]): string[] {
  const kept = [...new Set(requested ?? current ?? [])].filter((g) => groups.includes(g));
  return kept.length > 0 ? kept : groups.slice(0, 1);
}

/** Primary muscle groups of an exercise; the first group for rows without the field yet (fixture `primaryMuscles.json`). */
export function primaryMuscles(exercise: { muscleGroups: readonly string[]; primaryMuscleGroups?: readonly string[] | null }): string[] {
  return resolvePrimary(exercise.muscleGroups, exercise.primaryMuscleGroups ?? undefined);
}

/** Help line under the muscle groups in the exercise forms. */
export const PRIMARY_HINT = "Zaznacz partie wiodące; pozostałe liczą się jako poboczne (pół serii).";
