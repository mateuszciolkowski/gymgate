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

export const RECENT_LIMIT = 8;

/** Splits a listed (filtered, A-Z) set of exercises: the last used on top, newest first (#170); fixture `shared/parity/recentExercises.json`. */
export function splitRecent<T extends { id: string }>(list: T[], lastUsed: ReadonlyMap<string, string>): { recent: T[]; rest: T[] } {
  const time = (e: T) => new Date(lastUsed.get(e.id) ?? 0).getTime();
  const recent = list.filter((e) => lastUsed.has(e.id)).sort((a, b) => time(b) - time(a)).slice(0, RECENT_LIMIT);
  return { recent, rest: list.filter((e) => !recent.includes(e)) };
}
