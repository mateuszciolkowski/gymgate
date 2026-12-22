import type { Workout, WorkoutPlan } from "@/types";
import { remainingPlanExerciseIds } from "@/utils/planChecklist";
import { activeGroup, dayRowName, dayTitle, planKey } from "@/utils/planDays";
import { ownCopyOf, starterDays } from "@/utils/starterPlans";
import { entriesForAll } from "@/utils/superset";
import { planLabel } from "@/utils/workoutDates";

type Entries = Array<{ exerciseId: string; supersetGroup: string | null }>;

interface CopyDeps {
  plans: WorkoutPlan[];
  userId: string;
  duplicatePlan: (id: string, name: string, group?: { programId: string; programName: string }) => Promise<WorkoutPlan>;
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
  }) => Promise<Pick<Workout, "id" | "items">>;
  addExercises: (workoutId: string, entries: Entries) => Promise<void>;
  /** For a built-in plan (ADR 058): the user's plans, id and the copy action; the workout runs on the user's own copy. */
  copy?: CopyDeps;
}

/**
 * The plan's exercises go into its workout at the start (ADR 076). A failure only leaves the plan banner to add them.
 * A workout that already has exercises (the server returned the one in progress) is left as it is.
 */
export async function addPlanExercises(workout: Pick<Workout, "id" | "items">, plan: WorkoutPlan | undefined, addExercises: StartDeps["addExercises"]): Promise<void> {
  if (!plan || (workout.items?.length ?? 0) > 0) return;
  try {
    await addExercises(workout.id, entriesForAll(plan.items, remainingPlanExerciseIds(plan, [], []), []));
  } catch (error) {
    console.error("[startFromPlan] Failed to add the plan's exercises:", error);
  }
}

/**
 * The user's own copy of the starter day, with every other day of its plan (ADR 076). A retry after a failure adds only
 * the missing days to the copy already there. A single copied day (ADR 058) is reused as it is.
 */
async function ownStarterDay(template: WorkoutPlan, { plans, userId, duplicatePlan, activePlanKey, setActivePlanKey }: CopyDeps): Promise<WorkoutPlan> {
  const own = plans.filter((p) => p.creatorUserId === userId);
  const programName = template.programName;
  const mine = programName ? own.filter((p) => p.programId && p.programName === programName) : [];
  let copy = mine.find((p) => p.dayName === template.dayName) ?? (mine.length === 0 ? ownCopyOf(own, template, userId) : null);
  if (!copy || mine.length > 0) {
    const group = programName ? { programId: mine[0]?.programId ?? crypto.randomUUID(), programName } : undefined;
    for (const day of starterDays(plans, template)) {
      if (mine.some((p) => p.dayName === day.dayName)) continue;
      const added = group ? await duplicatePlan(day.id, dayRowName(group.programName, dayTitle(day)), group) : await duplicatePlan(day.id, day.name);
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
 * label (as WorkoutFormModal does), date = now, no gym, and the plan's exercises in it. Resolves to the id of the workout to open.
 */
export function startWorkoutFromPlan(template: WorkoutPlan, deps: StartDeps): Promise<string> {
  // A second tap while the first is still running opens the same workout; it must not add the exercises again.
  starting ??= start(template, deps).finally(() => {
    starting = null;
  });
  return starting;
}

let starting: Promise<string> | null = null;

async function start(template: WorkoutPlan, { activeWorkout, createWorkout, addExercises, copy }: StartDeps): Promise<string> {
  if (activeWorkout && activeWorkout.status !== "COMPLETED") return activeWorkout.id;
  // A built-in plan is a template: the workout runs on the user's own copy.
  const plan = copy && template.creatorUserId === null ? await ownStarterDay(template, copy) : template;
  const created = await createWorkout({
    workoutName: planLabel(plan),
    workoutDate: new Date().toISOString(),
    workoutPlanId: plan.id,
  });
  await addPlanExercises(created, plan, addExercises);
  return created.id;
}
