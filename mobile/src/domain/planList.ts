import type { PlanAudience, WorkoutPlan } from "./types";
import { freeCopyName } from "./validation";
import { fuzzyMatch } from "./fuzzyMatch";
import { bodyParts, exercisePrimaryMuscles } from "./muscles";

export type PlanListTab = "mine" | "builtin";
export type PlanSort = "az" | "za" | "newest" | "oldest";

/** Plans screen tabs (#123, fixture `planTabs.json`): own and built-in plans (community plans were removed, #403: other users' plans never show). */
export function planTabs(plans: WorkoutPlan[], userId: string): Record<PlanListTab, WorkoutPlan[]> {
  return {
    mine: plans.filter((p) => p.creatorUserId === userId),
    builtin: plans.filter((p) => p.creatorUserId === null),
  };
}

/** The tab the screen opens on: the first non-empty one, "mine" when all are empty. */
export function defaultPlanTab(counts: Record<PlanListTab, number>): PlanListTab {
  return (["mine", "builtin"] as const).find((t) => counts[t] > 0) ?? "mine";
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

/** Up to `max` distinct main body parts of the plan's exercises, in plan order (#304). */
export function planMuscles(plan: WorkoutPlan, max = 3): string[] {
  return [...new Set(plan.items.flatMap((i) => bodyParts(exercisePrimaryMuscles(i.exercise))))].slice(0, max);
}

/** "1 ćwiczenie", "2 ćwiczenia", "5 ćwiczeń" (PWA wording: no special case for 12-14 or 22+). */
export function exerciseCountLabel(n: number): string {
  return `${n} ${n === 1 ? "ćwiczenie" : n < 5 ? "ćwiczenia" : "ćwiczeń"}`;
}

/** Plan can be edited/deleted by its author, or by an admin when it is built-in. */
export function canEditPlan(plan: WorkoutPlan, userId: string, isAdmin: boolean): boolean {
  return plan.creatorUserId === userId || (isAdmin && plan.creatorUserId === null);
}

/** "Gotowe" filter (#402, fixture `planTemplates.json`): a chip per audience; men and women also see unisex plans, a missing audience is unisex. */
export type AudienceFilter = "all" | PlanAudience;

export const AUDIENCE_LABEL: Record<PlanAudience, string> = { MALE: "Mężczyzna", FEMALE: "Kobieta", UNISEX: "Dla każdego" };

export const AUDIENCE_FILTERS: [AudienceFilter, string][] = [
  ["all", "Wszystkie"],
  ["FEMALE", AUDIENCE_LABEL.FEMALE],
  ["MALE", AUDIENCE_LABEL.MALE],
  ["UNISEX", AUDIENCE_LABEL.UNISEX],
];

/** The chips to show: "Dla każdego" only when there is such a plan. */
export const audienceFilters = (plans: readonly { audience?: PlanAudience | null }[]): [AudienceFilter, string][] =>
  AUDIENCE_FILTERS.filter(([value]) => value !== "UNISEX" || plans.some((p) => (p.audience ?? "UNISEX") === "UNISEX"));

export function byAudience<P extends { audience?: PlanAudience | null }>(plans: readonly P[], filter: AudienceFilter): P[] {
  if (filter === "all") return [...plans];
  return plans.filter((p) => {
    const audience = p.audience ?? "UNISEX";
    return audience === filter || (filter !== "UNISEX" && audience === "UNISEX");
  });
}

/** Name offered for the user's own copy of a built-in plan (ADR 058): the plan's name, or "<name> (kopia N)" when the user already has it. */
export function copyName(templateName: string, ownNames: readonly string[]): string {
  return ownNames.includes(templateName) ? freeCopyName(templateName, new Set(ownNames)) : templateName;
}

/** Why the typed copy name cannot be used (same limits as the plan form), null = OK. */
export function copyNameError(name: string, ownNames: readonly string[]): string | null {
  const trimmed = name.trim();
  if (trimmed.length < 3) return "Nazwa planu musi mieć co najmniej 3 znaki";
  if (trimmed.length > 100) return "Nazwa planu może mieć maksymalnie 100 znaków";
  return ownNames.includes(trimmed) ? "Masz już plan o tej nazwie" : null;
}
