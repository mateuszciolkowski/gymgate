import { fuzzyMatch } from "./fuzzyMatch";
import { bodyPartLabel, bodyPartOf, exerciseMuscles, exercisePrimaryMuscles, muscleLabel } from "./muscles";

type SearchableExercise = {
  name: string;
  muscleGroups: string[];
  primaryMuscleGroups?: string[] | null;
  muscles?: string[] | null;
  primaryMuscles?: string[] | null;
};

/** The query matches a detailed muscle by enum value, Polish label or its body part's label (ADR 029). */
const muscleMatches = (m: string, q: string) =>
  fuzzyMatch(m, q) || fuzzyMatch(muscleLabel(m), q) || fuzzyMatch(bodyPartLabel(bodyPartOf(m)), q);

/** Muscle filter: no muscle picked lists all, else exercises with any picked muscle (a body part picks all of its muscles). */
export function exerciseHasMuscle(ex: SearchableExercise, picked: readonly string[]): boolean {
  return picked.length === 0 || exerciseMuscles(ex).some((m) => picked.includes(m));
}

/**
 * Search-box match of an exercise: name, detailed muscle enum value or Polish label, or its body part's label (D-18, ADR 029).
 * Same as `filterExercises` in the app (`mobile/src/domain/exerciseFilter.ts`); fixture `shared/parity/exerciseSearch.json`.
 */
export function exerciseMatchesQuery(ex: SearchableExercise, query: string): boolean {
  const q = query.trim();
  if (!q) return true;
  return fuzzyMatch(ex.name, q) || exerciseMuscles(ex).some((m) => muscleMatches(m, q));
}

/**
 * 0 when the exercise is listed for a primary group (or its name), 1 when only for a secondary one, per the query and
 * the group filter; the list sorts by it before A-Z. Same as `filterExercises` in the app; fixture `exerciseSearch.json` (ranking).
 */
export function exerciseRank(ex: SearchableExercise, query: string, picked: readonly string[] = []): number {
  const primary = exercisePrimaryMuscles(ex);
  const q = query.trim();
  const byQuery = q && !fuzzyMatch(ex.name, q) && !primary.some((m) => muscleMatches(m, q)) ? 1 : 0;
  const byMuscle = picked.length > 0 && !primary.some((m) => picked.includes(m)) ? 1 : 0;
  return byQuery + byMuscle;
}

export const RECENT_LIMIT = 8;

/** Splits a listed (filtered, A-Z) set of exercises: the last used on top, newest first (#170); fixture `shared/parity/recentExercises.json`. */
export function splitRecent<T extends { id: string }>(list: T[], lastUsed: ReadonlyMap<string, string>): { recent: T[]; rest: T[] } {
  const recent = doneExercises(list, lastUsed).slice(0, RECENT_LIMIT);
  return { recent, rest: list.filter((e) => !recent.includes(e)) };
}

/** The "Wykonywane" filter (#304): only the exercises the user has done, last done first, ties keep the list order. */
export function doneExercises<T extends { id: string }>(list: T[], lastUsed: ReadonlyMap<string, string>): T[] {
  const time = (e: T) => new Date(lastUsed.get(e.id) ?? 0).getTime();
  return list.filter((e) => lastUsed.has(e.id)).sort((a, b) => time(b) - time(a));
}
