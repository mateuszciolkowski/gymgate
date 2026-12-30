import { normalize } from "./fuzzyMatch";

/** A gym known only by a name typed before the list of gyms (ADR 018): its workouts are linked to no gym. */
export interface TypedGym {
  name: string;
  ids: string[];
}

/**
 * The names typed by hand, most workouts first (#633, ADR 148). Spellings that differ only in case, spaces, signs or Polish letters are one,
 * under the spelling used most (the first of equal ones). Same rules in both clients: `shared/parity/typedGyms.json`.
 */
export function typedGyms(workouts: ReadonlyArray<{ id: string; gymId?: string | null; gymName?: string | null }>): TypedGym[] {
  const groups = new Map<string, { ids: string[]; spellings: Map<string, number> }>();
  for (const { id, gymId, gymName } of workouts) {
    const name = gymName?.trim();
    if (gymId || !name) continue;
    const key = normalize(name).replace(/[^a-z0-9]/g, "") || name;
    const group = groups.get(key) ?? { ids: [], spellings: new Map<string, number>() };
    group.ids.push(id);
    group.spellings.set(name, (group.spellings.get(name) ?? 0) + 1);
    groups.set(key, group);
  }
  return [...groups.values()]
    .map(({ ids, spellings }) => ({ name: [...spellings].reduce((best, next) => (next[1] > best[1] ? next : best))[0], ids }))
    .sort((a, b) => b.ids.length - a.ids.length || a.name.localeCompare(b.name, "pl"));
}
