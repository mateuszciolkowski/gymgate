import { describe, expect, it, vi } from "vitest";
import type { WorkoutPlan } from "@/types";
import { startWorkoutFromPlan } from "./startFromPlan";

const plan = { id: "p1", name: "Push dzień", shortName: "Push" } as WorkoutPlan;

describe("startWorkoutFromPlan", () => {
  it("creates a draft with the plan id and short name, dated now, without a gym", async () => {
    const createWorkout = vi.fn().mockResolvedValue({ id: "w1" });
    const before = Date.now();
    const id = await startWorkoutFromPlan(plan, { activeWorkout: null, createWorkout });
    expect(id).toBe("w1");
    const arg = createWorkout.mock.calls[0][0];
    expect(arg).toMatchObject({ workoutName: "Push", workoutPlanId: "p1" });
    expect(arg).not.toHaveProperty("gymName");
    expect(new Date(arg.workoutDate).getTime()).toBeGreaterThanOrEqual(before);
  });

  it("uses the full name when the plan has no short name (ADR 024)", async () => {
    const createWorkout = vi.fn().mockResolvedValue({ id: "w1" });
    await startWorkoutFromPlan({ ...plan, shortName: null }, { activeWorkout: null, createWorkout });
    expect(createWorkout.mock.calls[0][0].workoutName).toBe("Push dzień");
  });

  it("opens the workout in progress instead of creating another", async () => {
    const createWorkout = vi.fn();
    const id = await startWorkoutFromPlan(plan, { activeWorkout: { id: "w0", status: "DRAFT" }, createWorkout });
    expect(id).toBe("w0");
    expect(createWorkout).not.toHaveBeenCalled();
  });

  it("starts a new one when the active workout is completed", async () => {
    const createWorkout = vi.fn().mockResolvedValue({ id: "w2" });
    expect(await startWorkoutFromPlan(plan, { activeWorkout: { id: "w0", status: "COMPLETED" }, createWorkout })).toBe("w2");
  });
});

describe("startWorkoutFromPlan on a built-in plan (#402, ADR 058)", () => {
  const builtIn = { id: "b1", name: "FBW Mężczyzna - Trening A", shortName: "FBW A", creatorUserId: null } as WorkoutPlan;

  it("copies the plan under its name and starts on the copy", async () => {
    const createWorkout = vi.fn().mockResolvedValue({ id: "w1" });
    const duplicatePlan = vi.fn().mockResolvedValue({ ...builtIn, id: "copy", creatorUserId: "u1" });
    await startWorkoutFromPlan(builtIn, { activeWorkout: null, createWorkout, copy: { plans: [], userId: "u1", duplicatePlan } });
    expect(duplicatePlan).toHaveBeenCalledWith("b1", "FBW Mężczyzna - Trening A");
    expect(createWorkout.mock.calls[0][0]).toMatchObject({ workoutPlanId: "copy", workoutName: "FBW A" });
  });

  it("reuses the user's plan with that name; copies nothing while a workout is in progress", async () => {
    const createWorkout = vi.fn().mockResolvedValue({ id: "w1" });
    const duplicatePlan = vi.fn();
    const own = { ...builtIn, id: "own", creatorUserId: "u1" } as WorkoutPlan;
    await startWorkoutFromPlan(builtIn, { activeWorkout: null, createWorkout, copy: { plans: [own], userId: "u1", duplicatePlan } });
    expect(createWorkout.mock.calls[0][0].workoutPlanId).toBe("own");
    expect(await startWorkoutFromPlan(builtIn, { activeWorkout: { id: "w9", status: "DRAFT" }, createWorkout, copy: { plans: [], userId: "u1", duplicatePlan } })).toBe("w9");
    expect(duplicatePlan).not.toHaveBeenCalled();
  });
});
