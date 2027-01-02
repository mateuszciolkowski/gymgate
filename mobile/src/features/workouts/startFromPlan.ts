import { completeWorkout, createPlan, createWorkout, deleteWorkout, duplicatePlan, duplicateProgram, getActiveWorkout, getProfile, listAllPlans, setActivePlan } from "@/db/repositories";
import type { Ctx } from "@/db/types";
import { activeGroup, dayRowName, dayTitle, planKey } from "@/domain/planDays";
import { fittedCopy } from "@/domain/planTailor";
import { builtInCopy, ownCopyOf, starterDays } from "@/domain/starterPlans";
import type { Workout, WorkoutPlan } from "@/domain/types";
import { abandonedDurationSeconds } from "@/domain/workoutTimer";

/**
 * The user's own copy of a built-in day, with every other day of its plan (ADR 076); also "Wybieram ten plan" (ADR 100). It becomes the active plan when
 * none is. A copy already there gets only the days it lacks; a single copied day (ADR 058) is reused as it is. `fitted`: the exercises of each day
 * changed to the survey's answers (ADR 115); such a copy never mixes with one that has other exercises.
 */
export function copyBuiltInPlan(ctx: Ctx, template: WorkoutPlan, fitted?: ReadonlyMap<string, string[]> | null): WorkoutPlan {
  const all = listAllPlans(ctx.db);
  const own = all.filter((p) => p.creatorUserId === ctx.userId);
  if (fitted && template.programName) {
    const days = starterDays(all, template);
    const { programId, programName, have } = fittedCopy(own, template.programName, days, fitted);
    const group = { programId: programId ?? ctx.newId(), programName };
    let first = have.find((p) => p.dayName === template.dayName);
    for (const day of days) {
      if (have.some((p) => p.dayName === day.dayName)) continue;
      const added = createPlan(ctx, {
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
    if (!activeGroup(own, getProfile(ctx.db)?.activePlanKey)) setActivePlan(ctx, planKey(first!));
    return first!;
  }
  const days = starterDays(all, template);
  const group = template.programName ? builtInCopy(own, { ...template, programName: template.programName }, days) : null;
  const mine = group?.have ?? [];
  let copy = mine.find((p) => p.dayName === template.dayName) ?? (mine.length === 0 ? ownCopyOf(own, template, ctx.userId) : null);
  if (!copy || mine.length > 0) {
    const missing = days.filter((d) => !mine.some((p) => p.dayName === d.dayName));
    if (!group) copy = duplicatePlan(ctx, template.id, template.name);
    else if (missing.length > 0) copy = duplicateProgram(ctx, missing.map((d) => d.id), group.programName, group.programId ?? undefined).find((p) => p.dayName === template.dayName) ?? copy;
  }
  const result = copy ?? template;
  if (!activeGroup(own, getProfile(ctx.db)?.activePlanKey)) setActivePlan(ctx, planKey(result));
  return result;
}

/** One tap on a plan: opens the workout in progress, if any (also the one a first of two quick taps just made), else starts a new one. */
export function openOrStartFromPlan(ctx: Ctx, plan: WorkoutPlan): Pick<Workout, "id"> {
  return getActiveWorkout(ctx.db) ?? startFromPlan(ctx, plan);
}

/** "Zakończ i zacznij …" (ADR 185): the running workout is finished as it is, or deleted when it has no set, and the plan's one starts. All or nothing. */
export function switchToPlan(ctx: Ctx, plan: WorkoutPlan): Pick<Workout, "id"> {
  const running = getActiveWorkout(ctx.db);
  if (running?.items.some((i) => i.sets.length > 0)) completeWorkout(ctx, running.id, abandonedDurationSeconds(running), { force: true });
  else if (running) deleteWorkout(ctx, running.id);
  return startFromPlan(ctx, plan);
}

/** A new workout from a plan, empty: the user picks "Dodaj wszystkie" or "Po kolei" there (ADR 083). A built-in plan runs on the user's own copy (ADR 058). */
export function startFromPlan(ctx: Ctx, template: WorkoutPlan, data: Partial<Parameters<typeof createWorkout>[1]> = {}): Pick<Workout, "id"> {
  const plan = template.creatorUserId === null ? copyBuiltInPlan(ctx, template) : template;
  return createWorkout(ctx, { workoutDate: new Date().toISOString(), workoutName: dayTitle(plan), ...data, workoutPlanId: plan.id });
}
