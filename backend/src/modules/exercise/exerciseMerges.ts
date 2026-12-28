import { db } from "../../config/txContext.js";

/** Ids of exercises an admin merged into another one (ADR 123), followed in what a device sends after it was offline. */

const LISTS = new Set(["exerciseIds", "alternativeExerciseIds"]);
/** Objects keyed by a plan exercise. */
const MAPS = new Set(["alternatives", "supersetGroups"]);
type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * `body` with every exercise id passed through `swap`. An exercise named twice after that stays once; it is never its own
 * alternative, and the superset of a dropped one goes with it, as in the merge itself.
 */
export function mapExerciseIds<T>(body: T, swap: (id: string) => string): T {
  const one = (v: unknown) => (typeof v === "string" ? swap(v) : v);
  const list = (v: unknown[]) => [...new Set(v.map(one))];
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk);
    if (!isObject(value)) return value;
    const ids = Array.isArray(value.exerciseIds) ? value.exerciseIds : [];
    return Object.fromEntries(
      Object.entries(value).map(([key, v]) => {
        if (key === "exerciseId") return [key, one(v)];
        if (LISTS.has(key) && Array.isArray(v)) return [key, list(v)];
        if (MAPS.has(key) && isObject(v)) return [key, key === "alternatives" ? alternatives(v) : supersets(v, ids)];
        return [key, walk(v)];
      }),
    );
  };
  // The exercise that already had the right id goes first: its own settings win.
  const keyed = (v: Json) => {
    const out: Json = {};
    for (const [id, x] of Object.entries(v).sort(([a], [b]) => Number(swap(a) !== a) - Number(swap(b) !== b))) out[swap(id)] ??= x;
    return out;
  };
  const alternatives = (v: Json) => Object.fromEntries(Object.entries(keyed(v)).map(([id, x]) => [id, Array.isArray(x) ? list(x).filter((a) => a !== id) : x]));
  const supersets = (v: Json, ids: unknown[]) => {
    const dropped = Object.keys(v).filter((id) => swap(id) !== id && ids.includes(swap(id))).map((id) => v[id]);
    return keyed(Object.fromEntries(Object.entries(v).filter(([, group]) => !dropped.includes(group))));
  };
  return walk(body) as T;
}

export const isMerged = async (id: string): Promise<boolean> => (await db().exerciseMerge.count({ where: { fromId: id } })) > 0;

/** Reads the table only when the body names an exercise. The same object back when nothing was merged. */
export const followMerges = async <T>(body: T): Promise<T> => {
  const ids = new Set<string>();
  mapExerciseIds(body, (id) => (ids.add(id), id));
  if (ids.size === 0) return body;
  const merges = new Map((await db().exerciseMerge.findMany({ where: { fromId: { in: [...ids] } } })).map((m) => [m.fromId, m.intoId]));
  return merges.size === 0 ? body : mapExerciseIds(body, (id) => merges.get(id) ?? id);
};
