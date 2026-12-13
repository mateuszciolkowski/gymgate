import { normalize } from "./fuzzyMatch";

export interface GymLike {
  id: string;
  name: string;
  street?: string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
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
