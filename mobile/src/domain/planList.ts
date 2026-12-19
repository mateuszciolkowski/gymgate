import type { WorkoutPlan } from "./types";
import { fuzzyMatch } from "./fuzzyMatch";
import { bodyParts, exercisePrimaryMuscles } from "./muscles";

export type PlanListTab = "mine" | "builtin" | "community";
export type PlanSort = "az" | "za" | "newest" | "oldest";

/** Plans screen tabs (#123, fixture `planTabs.json`): own, built-in, and other people's public plans. */
export function planTabs(plans: WorkoutPlan[], userId: string): Record<PlanListTab, WorkoutPlan[]> {
  return {
    mine: plans.filter((p) => p.creatorUserId === userId),
    builtin: plans.filter((p) => p.creatorUserId === null),
    community: plans.filter((p) => p.creatorUserId !== null && p.creatorUserId !== userId && p.isPublic),
  };
}

/** The tab the screen opens on: the first non-empty one, "mine" when all are empty. */
export function defaultPlanTab(counts: Record<PlanListTab, number>): PlanListTab {
  return (["mine", "builtin", "community"] as const).find((t) => counts[t] > 0) ?? "mine";
}

/** "Ulubione" on top, then "Pozostałe", each in the given order. */
export function planSections<P extends { isFavorite?: boolean }>(list: readonly P[]) {
  return { favorites: list.filter((p) => p.isFavorite), others: list.filter((p) => !p.isFavorite) };
}

/** Search (fuzzy, by full or short name) then sort, like the PWA. */
export function visiblePlans(list: WorkoutPlan[], search: string, sort: PlanSort): WorkoutPlan[] {
  const time = (p: WorkoutPlan) => new Date(p.createdAt).getTime();
  const cmp = {
    az: (a: WorkoutPlan, b: WorkoutPlan) => a.name.localeCompare(b.name, "pl"),
    za: (a: WorkoutPlan, b: WorkoutPlan) => b.name.localeCompare(a.name, "pl"),
    newest: (a: WorkoutPlan, b: WorkoutPlan) => time(b) - time(a),
    oldest: (a: WorkoutPlan, b: WorkoutPlan) => time(a) - time(b),
  }[sort];
  return list.filter((p) => fuzzyMatch(p.name, search) || fuzzyMatch(p.shortName ?? "", search)).sort(cmp);
}

/** Up to three distinct main body parts of the plan's exercises, in plan order (#304). */
export function planMuscles(plan: WorkoutPlan): string[] {
  return [...new Set(plan.items.flatMap((i) => bodyParts(exercisePrimaryMuscles(i.exercise))))].slice(0, 3);
}

/** "1 ćwiczenie", "2 ćwiczenia", "5 ćwiczeń" (PWA wording: no special case for 12-14 or 22+). */
export function exerciseCountLabel(n: number): string {
  return `${n} ${n === 1 ? "ćwiczenie" : n < 5 ? "ćwiczenia" : "ćwiczeń"}`;
}

/** Plan can be edited/deleted by its author, or by an admin when it is built-in. */
export function canEditPlan(plan: WorkoutPlan, userId: string, isAdmin: boolean): boolean {
  return plan.creatorUserId === userId || (isAdmin && plan.creatorUserId === null);
}
