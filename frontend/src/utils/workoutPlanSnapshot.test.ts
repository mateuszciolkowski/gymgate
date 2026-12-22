// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import type { Workout, WorkoutPlan } from "@/types";
import { planForWorkout, refreshStartPlan, saveStartPlan } from "./workoutPlanSnapshot";

const plan = (exerciseId: string, id = "p1") => ({ id, name: "FBW", items: [{ exerciseId, orderInPlan: 0 }] }) as unknown as WorkoutPlan;
const workout = (over: Partial<Workout> = {}) =>
  ({ id: "w1", status: "DRAFT", workoutPlanId: "p1", workoutDate: "2026-12-22T10:00:00.000Z", items: [], ...over }) as unknown as Workout;

describe("planForWorkout (ADR 074)", () => {
  beforeEach(() => localStorage.clear());

  it("a running workout keeps the day it started with, also when the coach deleted it", () => {
    saveStartPlan(workout(), [plan("old")]);
    expect(planForWorkout(workout(), [plan("new")])?.items[0].exerciseId).toBe("old");
    expect(planForWorkout(workout({ workoutPlanId: null }), [])?.items[0].exerciseId).toBe("old");
  });

  it("a finished workout and one started elsewhere use the live plan", () => {
    saveStartPlan(workout(), [plan("old")]);
    expect(planForWorkout(workout({ status: "COMPLETED" }), [plan("new")])?.items[0].exerciseId).toBe("new");
    expect(planForWorkout(workout({ id: "w2" }), [plan("new")])?.items[0].exerciseId).toBe("new");
    expect(planForWorkout(workout({ id: "w2", workoutPlanId: null }), [plan("new")])).toBeUndefined();
  });

  it("follows a workout started offline when the server gives it an id", () => {
    saveStartPlan(workout({ id: "temp_workout_1" }), [plan("old")]);
    expect(planForWorkout(workout({ id: "srv" }), [plan("new")])?.items[0].exerciseId).toBe("old");
    // Another workout of the same plan is not that one.
    expect(planForWorkout(workout({ id: "x", workoutDate: "2026-12-23T10:00:00.000Z" }), [plan("new")])?.items[0].exerciseId).toBe("new");
  });

  it("the user's own edit of the plan applies to the running workout", () => {
    saveStartPlan(workout(), [plan("old")]);
    refreshStartPlan(plan("other", "p2"));
    expect(planForWorkout(workout(), [])?.items[0].exerciseId).toBe("old");
    refreshStartPlan(plan("mine"));
    expect(planForWorkout(workout(), [])?.items[0].exerciseId).toBe("mine");
  });

  it("starting without a plan forgets the previous one", () => {
    saveStartPlan(workout(), [plan("old")]);
    saveStartPlan(workout({ id: "w2", workoutPlanId: null }), [plan("old")]);
    expect(planForWorkout(workout(), [plan("new")])?.items[0].exerciseId).toBe("new");
  });
});
