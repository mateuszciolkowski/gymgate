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
