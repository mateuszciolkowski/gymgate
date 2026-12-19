export type PlanTab = "mine" | "builtin" | "community";

interface TabPlan {
  creatorUserId: string | null;
  isPublic: boolean;
  isFavorite?: boolean;
}

/** Plans screen tabs (#123, fixture `planTabs.json`): own, built-in, and other people's public plans. */
export function planTabs<P extends TabPlan>(plans: readonly P[], userId: string): Record<PlanTab, P[]> {
  return {
    mine: plans.filter((p) => p.creatorUserId === userId),
    builtin: plans.filter((p) => p.creatorUserId === null),
    community: plans.filter((p) => p.creatorUserId !== null && p.creatorUserId !== userId && p.isPublic),
  };
}

/** The tab the screen opens on: the first non-empty one, "mine" when all are empty. */
export function defaultPlanTab(counts: Record<PlanTab, number>): PlanTab {
  return (["mine", "builtin", "community"] as const).find((t) => counts[t] > 0) ?? "mine";
}

/** "Ulubione" on top, then "Pozostałe", each in the given order. */
export function planSections<P extends { isFavorite?: boolean }>(list: readonly P[]) {
  return { favorites: list.filter((p) => p.isFavorite), others: list.filter((p) => !p.isFavorite) };
}
