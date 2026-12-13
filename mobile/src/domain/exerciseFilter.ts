import { fuzzyMatch } from "./fuzzyMatch";
import { MUSCLE_GROUPS } from "./muscleGroups";

export interface FilterableExercise {
  id: string;
  name: string;
  muscleGroups: string[];
  creatorUserId?: string | null;
}

export interface ExerciseFilter {
  userId: string;
  query: string;
  group?: string;
  onlyMine?: boolean;
  /** Exercises already in the workout (picker only). */
  excludeIds?: ReadonlySet<string>;
}

export const groupLabel = (group: string) => MUSCLE_GROUPS.find((m) => m.value === group)?.label ?? group;

/** Order of ExerciseList.tsx in the PWA; the query also matches the Polish group labels (D-18). */
export function filterExercises<T extends FilterableExercise>(all: T[], f: ExerciseFilter): T[] {
  const q = f.query.trim();
  return all
    .filter((e) => !f.group || e.muscleGroups.includes(f.group))
    .filter((e) => e.creatorUserId == null || e.creatorUserId === "1" || e.creatorUserId === f.userId)
    .filter((e) => !f.excludeIds?.has(e.id))
    .filter((e) => !q || fuzzyMatch(e.name, q) || e.muscleGroups.some((g) => fuzzyMatch(g, q) || fuzzyMatch(groupLabel(g), q)))
    .filter((e) => !f.onlyMine || e.creatorUserId === f.userId)
    .sort((a, b) => a.name.localeCompare(b.name, "pl"));
}

export const RECENT_LIMIT = 8;

/** Splits a listed (filtered, A-Z) set of exercises: the last used on top, newest first (#170); fixture `shared/parity/recentExercises.json`. */
export function splitRecent<T extends { id: string }>(list: T[], lastUsed: ReadonlyMap<string, string>): { recent: T[]; rest: T[] } {
  const time = (e: T) => new Date(lastUsed.get(e.id) ?? 0).getTime();
  const recent = list.filter((e) => lastUsed.has(e.id)).sort((a, b) => time(b) - time(a)).slice(0, RECENT_LIMIT);
  return { recent, rest: list.filter((e) => !recent.includes(e)) };
}
