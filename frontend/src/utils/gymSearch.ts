import { normalize } from "./fuzzyMatch";

export interface GymLike {
  id: string;
  name: string;
  street?: string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  website?: string | null;
}

const MAX_RESULTS = 30;

/** "Długa 3, Gdańsk", or the part that is known. */
export const gymAddress = (g: Pick<GymLike, "street" | "city">): string => [g.street, g.city].filter(Boolean).join(", ");

/** Gyms matching every typed word; with an empty query the default and recent ones (fixture `shared/parity/gymSearch.json`). */
export function searchGyms<T extends GymLike>(gyms: readonly T[], query: string, firstIds: readonly string[]): T[] {
  const q = normalize(query).trim();
  if (!q) return [...new Set(firstIds)].flatMap((id) => gyms.find((g) => g.id === id) ?? []);
  const words = q.split(/\s+/);
  return gyms
    .flatMap((gym) => {
      const name = normalize(gym.name);
      const address = normalize(gymAddress(gym));
      const text = `${name} ${address}`;
      return words.every((w) => text.includes(w)) ? [{ gym, key: `${name.startsWith(q) ? 0 : 1}${name}\n${address}` }] : [];
    })
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .slice(0, MAX_RESULTS)
    .map((r) => r.gym);
}

/** Names by id; gyms that share a name get the street, else the city: "Just Gym, Piotrkowska 3" (ADR 155). */
export function gymNamesById(gyms: readonly GymLike[]): Record<string, string> {
  const count = new Map<string, number>();
  for (const g of gyms) count.set(normalize(g.name), (count.get(normalize(g.name)) ?? 0) + 1);
  return Object.fromEntries(gyms.map((g) => [g.id, count.get(normalize(g.name))! > 1 ? [g.name, g.street || g.city].filter(Boolean).join(", ") : g.name]));
}

/** Chains whose branches carry the district or city in the name ("Zdrofit Adgar Plaza"), without spaces. */
const CHAINS = [
  "zdrofit", "xtremefitness", "wellfitness", "justgym", "cityfit", "36minut", "calypso", "rmggym",
  "fabrykaformy", "mcfit", "smartgym", "energyfitness", "bestgym", "fitfabric", "endorfinaplatinium", "fitstylezone",
  "fitnessforlife", "funfitii", "mrssporty", "cubefitness", "gymforyou", "gymno1", "gymcity", "emsfitfactory",
];
/** Names many unrelated gyms have. */
const COMMON_NAMES = ["silownia", "forma", "gym", "fitness", "fitnessclub", "fitnessklub", "klubfitness", "crossfit"];

/** Two branches of one chain, by name: a known chain, or the same name that is not a common one (ADR 155). */
export function sameChain(a: string | undefined, b: string | undefined): boolean {
  const [x, y] = [a, b].map((n) => normalize((n ?? "").split(",")[0]!).replace(/[^a-z0-9]/g, ""));
  if (!x || !y) return false;
  return (x === y && !COMMON_NAMES.includes(x)) || CHAINS.some((c) => x.startsWith(c) && y.startsWith(c));
}
