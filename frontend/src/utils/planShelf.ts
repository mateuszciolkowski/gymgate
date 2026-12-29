import { dayTitle, groupPlanDays, lastDoneDate, recommendedDayId, type DayFields } from "./planDays";

/** The Plany list (ADR 081, fixture `planShelf.json`): what is on top, what is open, when search shows. Same as the app's planShelf. */

interface ShelfGroup {
  key: string;
  days: readonly { isFavorite?: boolean; outsideGoal?: boolean }[];
}

export const isFavoriteGroup = (g: Pick<ShelfGroup, "days">): boolean => g.days.some((d) => !!d.isFavorite);

/** "Moje": the active plan, then favourites, then the rest, each in the given order. */
export function shelfOrder<G extends ShelfGroup>(groups: readonly G[], activeKey: string | null): G[] {
  const rank = (g: G) => (g.key === activeKey ? 0 : isFavoriteGroup(g) ? 1 : 2);
  return [0, 1, 2].flatMap((r) => groups.filter((g) => rank(g) === r));
}

/** The value is the same on every day of a plan (ADR 125). */
export const isOutsideGoal = (g: Pick<ShelfGroup, "days">): boolean => g.days.some((d) => !!d.outsideGoal);

const SHOWN_MAX = 3;

/** "Inne treningi" in "Nowy trening" (ADR 125): plans outside the weekly goal, then favourites, at most three. */
export function otherPlans<G extends ShelfGroup>(groups: readonly G[], activeKey: string | null): G[] {
  const rest = groups.filter((g) => g.key !== activeKey);
  return [...rest.filter(isOutsideGoal), ...rest.filter((g) => !isOutsideGoal(g) && isFavoriteGroup(g))].slice(0, SHOWN_MAX);
}

/** "Luźny trening" on Start (ADR 129): only plans outside the weekly goal, never the active one, at most three. */
export const extraPlans = <G extends ShelfGroup>(groups: readonly G[], activeKey: string | null): G[] =>
  groups.filter((g) => g.key !== activeKey && isOutsideGoal(g)).slice(0, SHOWN_MAX);

type OwnPlan = DayFields & { isFavorite?: boolean; outsideGoal?: boolean };
type Done = Parameters<typeof lastDoneDate>[1];

/** A plan as one row, with the day whose turn it is, which a tap starts. */
function rowOf<P extends OwnPlan>(g: ReturnType<typeof groupPlanDays<P>>[number], workouts: Done) {
  const day = g.days.find((d) => d.id === recommendedDayId(g.days, workouts)) ?? g.days[0]!;
  return { day, name: g.name, sub: g.programId ? dayTitle(day) : "" };
}

/** The rows of "Inne treningi". */
export const otherWorkouts = <P extends OwnPlan>(own: readonly P[], activeKey: string, workouts: Done) =>
  otherPlans(groupPlanDays(own), activeKey).map((g) => {
    const row = rowOf(g, workouts);
    return { ...row, sub: [row.sub, isOutsideGoal(g) && "poza celem"].filter(Boolean).join(" · ") };
  });

/** The rows of "Luźny trening". */
export const extraWorkouts = <P extends OwnPlan>(own: readonly P[], activeKey: string | null, workouts: Done) =>
  extraPlans(groupPlanDays(own), activeKey).map((g) => rowOf(g, workouts));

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
