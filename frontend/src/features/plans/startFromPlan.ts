import type { Workout, WorkoutPlan } from "@/types";
import { planLabel } from "@/utils/workoutDates";

interface StartDeps {
  /** The workout in progress (DRAFT / IN_PROGRESS), if any. */
  activeWorkout: Pick<Workout, "id" | "status"> | null;
  createWorkout: (data: {
    workoutName?: string;
    workoutDate: string;
    workoutPlanId: string;
  }) => Promise<Pick<Workout, "id">>;
}

/**
 * One-tap start from a plan card. Same rule as the "new workout" button: a workout in progress is
 * opened instead of starting a second one. Otherwise creates a draft with the plan id and the plan's
 * label (as WorkoutFormModal does), date = now, no gym. Resolves to the id of the workout to open.
 */
export async function startWorkoutFromPlan(plan: WorkoutPlan, { activeWorkout, createWorkout }: StartDeps): Promise<string> {
  if (activeWorkout && activeWorkout.status !== "COMPLETED") return activeWorkout.id;
  const created = await createWorkout({
    workoutName: planLabel(plan),
    workoutDate: new Date().toISOString(),
    workoutPlanId: plan.id,
  });
  return created.id;
}
