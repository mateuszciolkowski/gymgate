import { groupPlanDays, type DayFields } from "./planDays";

export type StarterWho = "men" | "women";

interface PlanLike {
  id: string;
  name: string;
  creatorUserId: string | null;
}

/** The user's own copy of a starter plan (same name), so "Rozpocznij" reuses it instead of copying again (ADR 058). */
export function ownCopyOf<P extends PlanLike>(plans: P[], template: PlanLike, userId: string): P | null {
  return plans.find((p) => p.creatorUserId === userId && p.name === template.name) ?? null;
}

/** Every day of the built-in plan that `template` is a day of, in day order: the starter copies the whole plan (ADR 076). */
export function starterDays<P extends PlanLike & DayFields>(plans: P[], template: P): P[] {
  if (!template.programId) return [template];
  return groupPlanDays(plans.filter((p) => p.creatorUserId === null && p.programId === template.programId))[0]?.days ?? [template];
}
