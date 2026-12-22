import type { Workout, WorkoutPlan } from "@/types";

/**
 * The plan day a running workout started with (ADR 074): a coach may change or delete the day meanwhile, and the workout
 * goes on as it began. Kept on this device only, one at a time, like the active workout.
 */
const KEY = "gymgate_start_plan";

interface Saved {
  workoutId: string;
  workoutDate: string;
  plan: WorkoutPlan;
}

function read(): Saved | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
  } catch {
    return null;
  }
}

function write(saved: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Storage full or blocked: the workout follows the live plan.
  }
}

/** Logout: nothing of the account stays on the device. */
export const clearStartPlan = (): void => localStorage.removeItem(KEY);

export function saveStartPlan(workout: Workout, plans: WorkoutPlan[]): void {
  localStorage.removeItem(KEY);
  const plan = plans.find((p) => p.id === workout.workoutPlanId);
  if (plan) write({ workoutId: workout.id, workoutDate: workout.workoutDate, plan });
}

/** The user's own edit of the plan does apply to the running workout, as before. */
export function refreshStartPlan(plan: WorkoutPlan): void {
  const saved = read();
  if (saved?.plan.id === plan.id) write({ ...saved, plan });
}

/** A workout started offline gets its server id later; its plan and start time stay. */
const isSame = (saved: Saved, w: Workout) =>
  saved.workoutId === w.id ||
  (saved.workoutId.startsWith("temp_") && Date.parse(saved.workoutDate) === Date.parse(w.workoutDate) && (!w.workoutPlanId || w.workoutPlanId === saved.plan.id));

export function planForWorkout(workout: Workout, plans: WorkoutPlan[]): WorkoutPlan | undefined {
  const saved = workout.status === "COMPLETED" ? null : read();
  if (saved && isSame(saved, workout)) return saved.plan;
  return workout.workoutPlanId ? plans.find((p) => p.id === workout.workoutPlanId) : undefined;
}
