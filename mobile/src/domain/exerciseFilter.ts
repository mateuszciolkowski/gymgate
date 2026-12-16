import { fuzzyMatch } from "./fuzzyMatch";
import { MUSCLE_GROUPS } from "./muscleGroups";
import { bodyPartLabel, bodyPartOf, bodyParts, exerciseMuscles, exercisePrimaryMuscles, muscleLabel } from "./muscles";

export interface FilterableExercise {
  id: string;
  name: string;
  muscleGroups: string[];
  primaryMuscleGroups?: string[] | null;
  muscles?: string[] | null;
  primaryMuscles?: string[] | null;
  creatorUserId?: string | null;
}

export interface ExerciseFilter {
  userId: string;
  query: string;
  /** Detailed muscles picked in the filter (a body part picks all of its muscles); empty or missing = all. */
  muscles?: readonly string[];
  onlyMine?: boolean;
  /** Exercises already in the workout (picker only). */
  excludeIds?: ReadonlySet<string>;
}

export const groupLabel = (group: string) => MUSCLE_GROUPS.find((m) => m.value === group)?.label ?? group;

/** Labels of the body parts an exercise mainly works ("Nogi", "Pośladki"): the tags on exercise cards (#304). */
export const mainPartLabels = (e: Parameters<typeof exercisePrimaryMuscles>[0]): string[] =>
  bodyParts(exercisePrimaryMuscles(e)).map(bodyPartLabel);

/** The query matches a detailed muscle by enum value, Polish label or its body part's label (ADR 029). */
const muscleMatches = (m: string, q: string) => fuzzyMatch(m, q) || fuzzyMatch(muscleLabel(m), q) || fuzzyMatch(bodyPartLabel(bodyPartOf(m)), q);

/** 0 when listed for a primary muscle (or the name), 1 when only for a secondary one, per query and muscle filter (PWA exerciseRank). */
function rank(e: FilterableExercise, q: string, muscles: readonly string[]): number {
  const primary = exercisePrimaryMuscles(e);
  const byQuery = q && !fuzzyMatch(e.name, q) && !primary.some((m) => muscleMatches(m, q)) ? 1 : 0;
  const byMuscle = muscles.length > 0 && !primary.some((m) => muscles.includes(m)) ? 1 : 0;
  return byQuery + byMuscle;
}

/**
 * Order of ExerciseList.tsx in the PWA; the query also matches the Polish group labels (D-18).
 * Primary-group matches come before secondary-only ones, A-Z inside (fixture `exerciseSearch.json`, ranking).
 */
export function filterExercises<T extends FilterableExercise>(all: T[], f: ExerciseFilter): T[] {
  const q = f.query.trim();
  const picked = f.muscles ?? [];
  const listed = all
    .filter((e) => picked.length === 0 || exerciseMuscles(e).some((m) => picked.includes(m)))
    .filter((e) => e.creatorUserId == null || e.creatorUserId === "1" || e.creatorUserId === f.userId)
    .filter((e) => !f.excludeIds?.has(e.id))
    .filter((e) => !q || fuzzyMatch(e.name, q) || exerciseMuscles(e).some((m) => muscleMatches(m, q)))
    .filter((e) => !f.onlyMine || e.creatorUserId === f.userId);
  const ranks = new Map(listed.map((e) => [e, rank(e, q, picked)]));
  return listed.sort((a, b) => ranks.get(a)! - ranks.get(b)! || a.name.localeCompare(b.name, "pl"));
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
