import { MUSCLE_GROUPS } from "@/constants";
import { fuzzyMatch } from "./fuzzyMatch";

/**
 * Search-box match of an exercise: name, muscle group enum value or its Polish label (D-18).
 * Same as `filterExercises` in the app (`mobile/src/domain/exerciseFilter.ts`); fixture `shared/parity/exerciseSearch.json`.
 */
export function exerciseMatchesQuery(ex: { name: string; muscleGroups: string[] }, query: string): boolean {
  const q = query.trim();
  if (!q) return true;
  return (
    fuzzyMatch(ex.name, q) ||
    ex.muscleGroups.some((mg) => {
      const label = MUSCLE_GROUPS.find((g) => g.value === mg)?.label ?? mg;
      return fuzzyMatch(mg, q) || fuzzyMatch(label, q);
    })
  );
}
