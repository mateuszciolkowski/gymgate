export type PlanTab = "mine" | "builtin";

interface TabPlan {
  creatorUserId: string | null;
  isFavorite?: boolean;
}

/** Plans screen tabs (#123, fixture `planTabs.json`): own and built-in plans (community plans were removed, #403: other users' plans never show). */
export function planTabs<P extends TabPlan>(plans: readonly P[], userId: string): Record<PlanTab, P[]> {
  return {
    mine: plans.filter((p) => p.creatorUserId === userId),
    builtin: plans.filter((p) => p.creatorUserId === null),
  };
}

/** The tab the screen opens on: the first non-empty one, "mine" when all are empty. */
export function defaultPlanTab(counts: Record<PlanTab, number>): PlanTab {
  return (["mine", "builtin"] as const).find((t) => counts[t] > 0) ?? "mine";
}

/** "Ulubione" on top, then "Pozostałe", each in the given order. */
export function planSections<P extends { isFavorite?: boolean }>(list: readonly P[]) {
  return { favorites: list.filter((p) => p.isFavorite), others: list.filter((p) => !p.isFavorite) };
}
