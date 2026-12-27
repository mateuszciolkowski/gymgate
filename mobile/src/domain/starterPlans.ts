import { groupPlanDays, programCopyName, dayTitle, type DayFields } from "./planDays";
import { ownPlanName } from "./planFamilies";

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

/**
 * Where the days of a built-in plan go: the copy already there (also under the plan's full name, as before #593), else a new one.
 * The audience tells a woman's "FBW 2 dni" from a man's, whose copy is then "FBW 2 dni (kopia)".
 */
export function builtInCopy<P extends PlanLike & DayFields & { audience?: string | null }>(own: readonly P[], template: P & { programName: string }, days: readonly P[]): { programId: string | null; programName: string; have: P[] } {
  const base = ownPlanName(template.programName, days.length);
  const isCopy = (p: P) =>
    !!p.programId && !!p.programName && (p.programName === template.programName || ((p.programName === base || p.programName.startsWith(`${base} (kopia`)) && (p.audience ?? null) === (template.audience ?? null)));
  const found = own.find(isCopy);
  if (found) return { programId: found.programId!, programName: found.programName!, have: own.filter((p) => p.programId === found.programId) };
  return { programId: null, programName: programCopyName(base, days.map(dayTitle), own.map((p) => p.name)), have: [] };
}
