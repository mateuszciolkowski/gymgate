import type { Workout, WorkoutPlan } from "@/types";
import { ownCopyOf } from "@/utils/starterPlans";
import { planLabel } from "@/utils/workoutDates";

interface StartDeps {
  /** The workout in progress (DRAFT / IN_PROGRESS), if any. */
  activeWorkout: Pick<Workout, "id" | "status"> | null;
  createWorkout: (data: {
    workoutName?: string;
    workoutDate: string;
    workoutPlanId: string;
  }) => Promise<Pick<Workout, "id">>;
  /** For a built-in plan (ADR 058): the user's plans, id and the copy action; the workout runs on the user's own copy. */
  copy?: {
    plans: WorkoutPlan[];
    userId: string;
    duplicatePlan: (id: string, name: string) => Promise<WorkoutPlan>;
  };
}

/**
 * One-tap start from a plan card. Same rule as the "new workout" button: a workout in progress is
 * opened instead of starting a second one. Otherwise creates a draft with the plan id and the plan's
 * label (as WorkoutFormModal does), date = now, no gym. Resolves to the id of the workout to open.
 */
export async function startWorkoutFromPlan(template: WorkoutPlan, { activeWorkout, createWorkout, copy }: StartDeps): Promise<string> {
  if (activeWorkout && activeWorkout.status !== "COMPLETED") return activeWorkout.id;
  // A built-in plan is a template: copy it under its name, or reuse the user's plan with that name.
  const plan =
    copy && template.creatorUserId === null
      ? (ownCopyOf(copy.plans, template, copy.userId) ?? (await copy.duplicatePlan(template.id, template.name)))
      : template;
  const created = await createWorkout({
    workoutName: planLabel(plan),
    workoutDate: new Date().toISOString(),
    workoutPlanId: plan.id,
  });
  return created.id;
}
