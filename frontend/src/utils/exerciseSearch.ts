import { MUSCLE_GROUPS } from "@/constants";
import { fuzzyMatch } from "./fuzzyMatch";
import { primaryMuscles } from "./primaryMuscles";

type SearchableExercise = { name: string; muscleGroups: string[]; primaryMuscleGroups?: string[] | null };

const groupMatches = (group: string, q: string) =>
  fuzzyMatch(group, q) || fuzzyMatch(MUSCLE_GROUPS.find((g) => g.value === group)?.label ?? group, q);

/**
 * Search-box match of an exercise: name, muscle group enum value or its Polish label (D-18).
 * Same as `filterExercises` in the app (`mobile/src/domain/exerciseFilter.ts`); fixture `shared/parity/exerciseSearch.json`.
 */
export function exerciseMatchesQuery(ex: { name: string; muscleGroups: string[] }, query: string): boolean {
  const q = query.trim();
  if (!q) return true;
  return fuzzyMatch(ex.name, q) || ex.muscleGroups.some((mg) => groupMatches(mg, q));
}

/**
 * 0 when the exercise is listed for a primary group (or its name), 1 when only for a secondary one, per the query and
 * the group filter; the list sorts by it before A-Z. Same as `filterExercises` in the app; fixture `exerciseSearch.json` (ranking).
 */
export function exerciseRank(ex: SearchableExercise, query: string, group?: string): number {
  const primary = primaryMuscles(ex);
  const q = query.trim();
  const byQuery = q && !fuzzyMatch(ex.name, q) && !primary.some((g) => groupMatches(g, q)) ? 1 : 0;
  const byGroup = group && !primary.includes(group) ? 1 : 0;
  return byQuery + byGroup;
}

export const RECENT_LIMIT = 8;

/** Splits a listed (filtered, A-Z) set of exercises: the last used on top, newest first (#170); fixture `shared/parity/recentExercises.json`. */
export function splitRecent<T extends { id: string }>(list: T[], lastUsed: ReadonlyMap<string, string>): { recent: T[]; rest: T[] } {
  const time = (e: T) => new Date(lastUsed.get(e.id) ?? 0).getTime();
  const recent = list.filter((e) => lastUsed.has(e.id)).sort((a, b) => time(b) - time(a)).slice(0, RECENT_LIMIT);
  return { recent, rest: list.filter((e) => !recent.includes(e)) };
}
