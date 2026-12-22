import { addExercisesWithPairs, createWorkout, duplicatePlan, duplicateProgram, getActiveWorkout, getPlan, getProfile, listAllPlans, setActivePlan } from "@/db/repositories";
import type { Ctx } from "@/db/types";
import { activeGroup, planKey } from "@/domain/planDays";
import { remainingPlanExerciseIds } from "@/domain/planNext";
import { ownCopyOf, starterDays } from "@/domain/starterPlans";
import type { Workout, WorkoutPlan } from "@/domain/types";
import { planLabel } from "@/domain/workoutDates";

/**
 * The user's own copy of the starter day, with every other day of its plan (ADR 076); it becomes the active plan when
 * none is. A copy already there gets only the days it lacks; a single copied day (ADR 058) is reused as it is.
 */
function ownStarterDay(ctx: Ctx, template: WorkoutPlan): WorkoutPlan {
  const all = listAllPlans(ctx.db);
  const own = all.filter((p) => p.creatorUserId === ctx.userId);
  const programName = template.programName;
  const mine = programName ? own.filter((p) => p.programId && p.programName === programName) : [];
  let copy = mine.find((p) => p.dayName === template.dayName) ?? (mine.length === 0 ? ownCopyOf(own, template, ctx.userId) : null);
  if (!copy || mine.length > 0) {
    const missing = starterDays(all, template).filter((d) => !mine.some((p) => p.dayName === d.dayName));
    if (!programName) copy = duplicatePlan(ctx, template.id, template.name);
    else if (missing.length > 0) copy = duplicateProgram(ctx, missing.map((d) => d.id), programName, mine[0]?.programId ?? undefined).find((p) => p.dayName === template.dayName) ?? copy;
  }
  const result = copy ?? template;
  if (!activeGroup(own, getProfile(ctx.db)?.activePlanKey)) setActivePlan(ctx, planKey(result));
  return result;
}

/** One tap on a plan: opens the workout in progress, if any (also the one a first of two quick taps just made), else starts a new one. */
export function openOrStartFromPlan(ctx: Ctx, plan: WorkoutPlan): Pick<Workout, "id"> {
  return getActiveWorkout(ctx.db) ?? startFromPlan(ctx, plan);
}

/** A new workout from a plan, with the plan's exercises already in it (ADR 076). A built-in plan runs on the user's own copy (ADR 058). */
export function startFromPlan(ctx: Ctx, template: WorkoutPlan, data: Partial<Parameters<typeof createWorkout>[1]> = {}): Pick<Workout, "id"> {
  const plan = template.creatorUserId === null ? ownStarterDay(ctx, template) : template;
  const workout = createWorkout(ctx, { workoutDate: new Date().toISOString(), workoutName: planLabel(plan), ...data, workoutPlanId: plan.id });
  // Read again: the plan on screen may be older than the one on the device.
  addExercisesWithPairs(ctx, workout.id, remainingPlanExerciseIds(getPlan(ctx.db, plan.id), [], []));
  return workout;
}
