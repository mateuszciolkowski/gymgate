import { lastDoneDate } from "./planDays";

/** The Plany list (ADR 081, fixture `planShelf.json`): what is on top, what is open, when search shows. Same as the PWA's planShelf. */

interface ShelfGroup {
  key: string;
  days: readonly { isFavorite?: boolean }[];
}

export const isFavoriteGroup = (g: Pick<ShelfGroup, "days">): boolean => g.days.some((d) => !!d.isFavorite);

/** "Moje": the active plan, then favourites, then the rest, each in the given order. */
export function shelfOrder<G extends ShelfGroup>(groups: readonly G[], activeKey: string | null): G[] {
  const rank = (g: G) => (g.key === activeKey ? 0 : isFavoriteGroup(g) ? 1 : 2);
  return [0, 1, 2].flatMap((r) => groups.filter((g) => rank(g) === r));
}

/**
 * Keys of the open plans. The active one is always open; `picked` is the plan the user opened (null = closed it,
 * undefined = nothing chosen yet). With no active plan on the list the first one starts open.
 */
export function openPlans(keys: readonly string[], activeKey: string | null, picked: string | null | undefined): string[] {
  const active = activeKey !== null && keys.includes(activeKey) ? [activeKey] : [];
  if (picked && keys.includes(picked)) return [...new Set([...active, picked])];
  if (active.length > 0 || picked === null) return active;
  return keys.slice(0, 1);
}

/** Search and sorting only when there is something to search through. */
export const planToolsShown = (count: number): boolean => count >= 6;

/** When any day of the plan was last done; null when never. */
export function programLastDone(days: readonly { id: string }[], workouts: Parameters<typeof lastDoneDate>[1]): string | null {
  return days.reduce<string | null>((last, d) => {
    const at = lastDoneDate(d.id, workouts);
    return at && (!last || Date.parse(at) > Date.parse(last)) ? at : last;
  }, null);
}
