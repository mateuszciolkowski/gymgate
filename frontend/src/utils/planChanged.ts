import { diffVersions } from "@/features/plans/planHistory";
import type { WorkoutPlan } from "@/types";

/** What a plan editor changes: the names, who it is for, and the exercises with their order, alternatives and pairs. */
function content(plan: WorkoutPlan) {
  const items = [...plan.items].sort((a, b) => a.orderInPlan - b.orderInPlan);
  return JSON.stringify([
    plan.name,
    plan.programName ?? null,
    plan.dayName ?? null,
    plan.audience ?? "UNISEX",
    items.map((i) => [i.exerciseId, i.alternativeExerciseIds ?? [], i.supersetGroup ?? null]),
  ]);
}

/** Whether two copies of a plan day have the same content (ADR 182). Its place among the days, version and times do not count. */
export const samePlan = (a: WorkoutPlan, b: WorkoutPlan): boolean => content(a) === content(b);

/** The plan was changed elsewhere since the edit started; `plan` is how it is now. */
export class PlanChangedError extends Error {
  readonly plan: WorkoutPlan;
  constructor(plan: WorkoutPlan) {
    super("Plan zmienił się w trakcie edycji");
    this.plan = plan;
  }
}

/** The parts of a form's draft that are compared. `alternatives` = exercise id → ids. */
export interface PlanSide {
  programName?: string;
  name: string;
  audience: string;
  items: { exerciseId: string; name: string; alternativeIds: string[]; supersetGroup: string | null }[];
}

export interface PlanSideChange {
  sign: "+" | "−" | "↕" | "✎";
  text: string;
}

/** Each exercise of a pair → its partner; group ids differ between saves, so only who is with whom counts. */
function partners(items: PlanSide["items"]): string {
  const pairs = items.flatMap((a) => items.filter((b) => a.supersetGroup && a.supersetGroup === b.supersetGroup && a.exerciseId < b.exerciseId).map((b) => `${a.exerciseId}+${b.exerciseId}`));
  return pairs.sort().join();
}

/** What one side did to the plan since the edit started, in words: exercises first, then the rest (ADR 182). */
export function planSideChanges(from: PlanSide, to: PlanSide): PlanSideChange[] {
  const version = (s: PlanSide) => ({ version: 1, name: s.name.trim(), shortName: null, isPublic: false, createdAt: "", exercises: s.items.map((i) => ({ exerciseId: i.exerciseId, name: i.name })) });
  const exercises: PlanSideChange[] = [];
  const rest: PlanSideChange[] = [];
  let moved = false;
  for (const c of diffVersions(version(from), version(to))) {
    if (c.type === "added") exercises.push({ sign: "+", text: c.name });
    else if (c.type === "removed") exercises.push({ sign: "−", text: c.name });
    else if (c.type === "moved") moved = true;
    else if (c.type === "name") rest.push({ sign: "✎", text: `Nazwa: ${c.to || "brak"}` });
  }
  if (moved) exercises.push({ sign: "↕", text: "Inna kolejność ćwiczeń" });
  if ((from.programName ?? "").trim() !== (to.programName ?? "").trim()) rest.push({ sign: "✎", text: `Nazwa planu: ${to.programName?.trim() || "brak"}` });
  const before = new Map(from.items.map((i) => [i.exerciseId, i.alternativeIds.join()]));
  for (const i of to.items) if (before.has(i.exerciseId) && before.get(i.exerciseId) !== i.alternativeIds.join()) rest.push({ sign: "✎", text: `Alternatywy: ${i.name}` });
  const kept = (s: PlanSide, other: PlanSide) => s.items.filter((i) => other.items.some((o) => o.exerciseId === i.exerciseId));
  if (partners(kept(from, to)) !== partners(kept(to, from))) rest.push({ sign: "✎", text: "Superserie" });
  if (from.audience !== to.audience) rest.push({ sign: "✎", text: "Dla kogo jest plan" });
  return [...exercises, ...rest];
}

/** "dziś 14:32" or "2 sty, 14:32". */
export function savedAtLabel(iso: string, now: Date, timeZone?: string): string {
  const at = new Date(iso);
  const day = (d: Date) => d.toLocaleDateString("pl-PL", { day: "numeric", month: "short", timeZone });
  const hour = at.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit", timeZone });
  return day(at) === day(now) && now.getTime() - at.getTime() < 86_400_000 ? `dziś ${hour}` : `${day(at)}, ${hour}`;
}
