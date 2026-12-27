import type { PlanAudience, Workout, WorkoutPlan } from "@/types";
import { activeGroup, dayRowName, dayTitle, planKey } from "@/utils/planDays";
import { fittedCopy } from "@/utils/planTailor";
import { builtInCopy, ownCopyOf, starterDays } from "@/utils/starterPlans";
import { planLabel } from "@/utils/workoutDates";

interface CopyDeps {
  plans: WorkoutPlan[];
  userId: string;
  duplicatePlan: (id: string, name: string, group?: { programId: string; programName: string }) => Promise<WorkoutPlan>;
  /** For a plan fitted to the survey's answers (ADR 115). */
  createPlan?: (data: { name: string; exerciseIds: string[]; isPublic: boolean; audience?: PlanAudience; programId: string; programName: string; dayName: string | null; dayOrder: number | null }) => Promise<WorkoutPlan>;
  activePlanKey?: string | null;
  /** The copy becomes the active plan when none is (ADR 076). */
  setActivePlanKey?: (key: string) => Promise<void>;
}

interface StartDeps {
  /** The workout in progress (DRAFT / IN_PROGRESS), if any. */
  activeWorkout: Pick<Workout, "id" | "status"> | null;
  createWorkout: (data: {
    workoutName?: string;
    workoutDate: string;
    workoutPlanId: string;
  }) => Promise<Pick<Workout, "id">>;
  /** For a built-in plan (ADR 058): the user's plans, id and the copy action; the workout runs on the user's own copy. */
  copy?: CopyDeps;
}

/**
 * The user's own copy of a built-in day, with every other day of its plan (ADR 076); also "Wybieram ten plan" (ADR 100). A retry after a failure adds only
 * the missing days to the copy already there. A single copied day (ADR 058) is reused as it is. `fitted`: the exercises of each day changed to the
 * survey's answers (ADR 115); such a copy never mixes with one that has other exercises.
 */
export async function copyBuiltInPlan(template: WorkoutPlan, { plans, userId, duplicatePlan, createPlan, activePlanKey, setActivePlanKey }: CopyDeps, fitted?: ReadonlyMap<string, string[]> | null): Promise<WorkoutPlan> {
  const own = plans.filter((p) => p.creatorUserId === userId);
  if (fitted && createPlan && template.programName) {
    const days = starterDays(plans, template);
    const { programId, programName, have } = fittedCopy(own, template.programName, days, fitted);
    const group = { programId: programId ?? crypto.randomUUID(), programName };
    let first = have.find((p) => p.dayName === template.dayName);
    for (const day of days) {
      if (have.some((p) => p.dayName === day.dayName)) continue;
      const added = await createPlan({
        name: dayRowName(programName, dayTitle(day)),
        exerciseIds: fitted.get(day.id)!,
        isPublic: false,
        ...(day.audience && { audience: day.audience }),
        ...group,
        dayName: day.dayName ?? null,
        dayOrder: day.dayOrder ?? null,
      });
      if (day.id === template.id) first = added;
    }
    if (setActivePlanKey && !activeGroup(own, activePlanKey)) setActivePlanKey(planKey(first!)).catch(() => {});
    return first!;
  }
  const days = starterDays(plans, template);
  const group = template.programName ? builtInCopy(own, { ...template, programName: template.programName }, days) : null;
  const mine = group?.have ?? [];
  let copy = mine.find((p) => p.dayName === template.dayName) ?? (mine.length === 0 ? ownCopyOf(own, template, userId) : null);
  if (!copy || mine.length > 0) {
    const joined = group && { programId: group.programId ?? crypto.randomUUID(), programName: group.programName };
    for (const day of days) {
      if (mine.some((p) => p.dayName === day.dayName)) continue;
      const added = joined ? await duplicatePlan(day.id, dayRowName(joined.programName, dayTitle(day)), joined) : await duplicatePlan(day.id, day.name);
      if (day.id === template.id) copy = added;
    }
  }
  const result = copy ?? template;
  if (setActivePlanKey && !activeGroup(own, activePlanKey)) setActivePlanKey(planKey(result)).catch(() => {});
  return result;
}

/**
 * One-tap start from a plan card. Same rule as the "new workout" button: a workout in progress is
 * opened instead of starting a second one. Otherwise creates a draft with the plan id and the plan's
 * label (as WorkoutFormModal does), date = now, no gym. It opens empty: the user picks "Dodaj wszystkie" or "Po kolei" there (ADR 083). Resolves to the id of the workout to open.
 */
export function startWorkoutFromPlan(template: WorkoutPlan, deps: StartDeps): Promise<string> {
  // A second tap while the first is still running opens the same workout; it must not copy a built-in plan twice.
  starting ??= start(template, deps).finally(() => {
    starting = null;
  });
  return starting;
}

let starting: Promise<string> | null = null;

async function start(template: WorkoutPlan, { activeWorkout, createWorkout, copy }: StartDeps): Promise<string> {
  if (activeWorkout && activeWorkout.status !== "COMPLETED") return activeWorkout.id;
  // A built-in plan is a template: the workout runs on the user's own copy.
  const plan = copy && template.creatorUserId === null ? await copyBuiltInPlan(template, copy) : template;
  const created = await createWorkout({
    workoutName: planLabel(plan),
    workoutDate: new Date().toISOString(),
    workoutPlanId: plan.id,
  });
  return created.id;
}
