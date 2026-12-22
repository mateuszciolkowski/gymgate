import { groupPlanDays, type DayFields } from "./planDays";

export type StarterWho = "men" | "women";

/** Built-in plan names offered on an empty trainings list (#209), without the version suffix. */
const STARTER_PREFIX: Record<StarterWho, string> = {
  men: "FBW Mężczyzna - Trening A",
  women: "FBW Kobieta - Trening A",
};

interface PlanLike {
  id: string;
  name: string;
  isPublic: boolean;
  creatorUserId: string | null;
}

/** The built-in "Trening A" for men or women; the newest version by name, null when not on the device (fixture `starterPlans.json`). */
export function starterPlan<P extends PlanLike>(plans: P[], who: StarterWho): P | null {
  const matching = plans
    .filter((p) => p.isPublic && p.creatorUserId === null && p.name.startsWith(STARTER_PREFIX[who]))
    .sort((a, b) => a.name.localeCompare(b.name));
  return matching.at(-1) ?? null;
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
