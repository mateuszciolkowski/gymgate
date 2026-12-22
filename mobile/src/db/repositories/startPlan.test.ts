import { eq } from "drizzle-orm";
import { plans, workouts } from "../schema";
import { seedExercise, setupWorld } from "../testing";
import { upsertPlan } from "../../sync/apply";
import { addExerciseWithPair, completeWorkout, createPlan, createWorkout, getPlan, getWorkout, planOfWorkout, skipPlanExercise, updatePlan } from "./index";
import { deletePlanRows } from "./plans";

const [A, B, C] = [1, 2, 3].map((n) => `aaaaaaaa-0000-4000-8000-00000000000${n}`) as [string, string, string];

function world() {
  const w = setupWorld();
  seedExercise(w.db, A, "Przysiad");
  seedExercise(w.db, B, "Wyciskanie");
  seedExercise(w.db, C, "Wiosłowanie");
  const plan = createPlan(w.ctx, { name: "FBW", exerciseIds: [A, B], isPublic: false, supersetGroups: { [A]: "g", [B]: "g" } });
  /** What pull does when the coach sent the plan with other exercises. */
  const coachSends = (exerciseIds: string[]) => {
    const { items: _items, ...row } = getPlan(w.db, plan.id)!;
    upsertPlan(w.db, { ...row, items: exerciseIds.map((exerciseId, orderInPlan) => ({ id: `n${orderInPlan}`, exerciseId, orderInPlan, alternativeExerciseIds: [] })) } as never);
  };
  const ids = (workoutId: string) => planOfWorkout(w.db, workoutId)?.items.map((i) => i.exerciseId);
  return { ...w, plan, coachSends, ids };
}

describe("the plan day a running workout started with (ADR 074)", () => {
  it("stays when a coach changes the day, for hints, pairs and skips", () => {
    const { db, ctx, plan, coachSends, ids } = world();
    const w = createWorkout(ctx, { workoutPlanId: plan.id });
    coachSends([C]);
    expect(ids(w.id)).toEqual([A, B]);
    expect(addExerciseWithPair(ctx, w.id, A).map((i) => i.exerciseId)).toEqual([A, B]);
    skipPlanExercise(ctx, w.id, B);
    expect(getWorkout(db, w.id)!.skippedPlanExerciseIds).toEqual([B]);
    expect(() => skipPlanExercise(ctx, w.id, C)).toThrow("Ćwiczenie nie należy do planu tego treningu");
  });

  it("stays also when the day was deleted", () => {
    const { db, ctx, plan, ids } = world();
    const w = createWorkout(ctx, { workoutPlanId: plan.id });
    deletePlanRows(db, plan.id);
    expect(db.select().from(plans).where(eq(plans.id, plan.id)).get()).toBeUndefined();
    expect(ids(w.id)).toEqual([A, B]);
    skipPlanExercise(ctx, w.id, A);
    expect(getWorkout(db, w.id)!.skippedPlanExerciseIds).toEqual([A]);
  });

  it("a finished workout drops it and follows the live plan", () => {
    const { db, ctx, plan, coachSends, ids } = world();
    const w = createWorkout(ctx, { workoutPlanId: plan.id });
    coachSends([C]);
    completeWorkout(ctx, w.id, 60, { force: true });
    expect(ids(w.id)).toEqual([C]);
    expect(db.select({ p: workouts.startPlan }).from(workouts).all()).toEqual([{ p: null }]);
  });

  it("the user's own edit does apply to the running workout", () => {
    const { ctx, plan, ids } = world();
    const w = createWorkout(ctx, { workoutPlanId: plan.id });
    updatePlan(ctx, plan.id, { exerciseIds: [B, C] });
    expect(ids(w.id)).toEqual([B, C]);
  });

  it("a workout started on another device or by an older build uses the live plan", () => {
    const { db, ctx, plan, coachSends, ids } = world();
    const w = createWorkout(ctx, { workoutPlanId: plan.id });
    db.update(workouts).set({ startPlan: null }).run();
    coachSends([C]);
    expect(ids(w.id)).toEqual([C]);
    expect(ids(createWorkout(ctx, {}).id)).toBeUndefined();
  });
});
