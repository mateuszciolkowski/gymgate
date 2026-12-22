import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkoutPlan } from "@/types";
import { startWorkoutFromPlan } from "./startFromPlan";

const item = (exerciseId: string, orderInPlan: number, supersetGroup: string | null = null) => ({ exerciseId, orderInPlan, supersetGroup });
const plan = { id: "p1", name: "Push dzień", shortName: "Push", items: [item("c", 3), item("a", 1, "g"), item("b", 2, "g")] } as unknown as WorkoutPlan;
const addExercises = vi.fn().mockResolvedValue(undefined);
beforeEach(() => addExercises.mockReset().mockResolvedValue(undefined));

describe("startWorkoutFromPlan", () => {
  it("creates a draft with the plan id and short name, dated now, without a gym", async () => {
    const createWorkout = vi.fn().mockResolvedValue({ id: "w1" });
    const before = Date.now();
    const id = await startWorkoutFromPlan(plan, { activeWorkout: null, createWorkout, addExercises });
    expect(id).toBe("w1");
    const arg = createWorkout.mock.calls[0][0];
    expect(arg).toMatchObject({ workoutName: "Push", workoutPlanId: "p1" });
    expect(arg).not.toHaveProperty("gymName");
    expect(new Date(arg.workoutDate).getTime()).toBeGreaterThanOrEqual(before);
  });

  it("puts the plan's exercises into the workout in plan order, pairs with their group (ADR 076)", async () => {
    const createWorkout = vi.fn().mockResolvedValue({ id: "w1", items: [] });
    await startWorkoutFromPlan(plan, { activeWorkout: null, createWorkout, addExercises });
    expect(addExercises).toHaveBeenCalledExactlyOnceWith("w1", [
      { exerciseId: "a", supersetGroup: "g" },
      { exerciseId: "b", supersetGroup: "g" },
      { exerciseId: "c", supersetGroup: null },
    ]);
  });

  it("still opens the workout when adding them fails, and leaves a workout that already has exercises alone", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    addExercises.mockRejectedValueOnce(new Error("offline"));
    expect(await startWorkoutFromPlan(plan, { activeWorkout: null, createWorkout: vi.fn().mockResolvedValue({ id: "w1", items: [] }), addExercises })).toBe("w1");
    addExercises.mockClear();
    await startWorkoutFromPlan(plan, { activeWorkout: null, createWorkout: vi.fn().mockResolvedValue({ id: "w2", items: [{}] }), addExercises });
    expect(addExercises).not.toHaveBeenCalled();
  });

  it("uses the full name when the plan has no short name (ADR 024)", async () => {
    const createWorkout = vi.fn().mockResolvedValue({ id: "w1" });
    await startWorkoutFromPlan({ ...plan, shortName: null }, { activeWorkout: null, createWorkout, addExercises });
    expect(createWorkout.mock.calls[0][0].workoutName).toBe("Push dzień");
  });

  it("a second quick tap opens the same workout and adds the exercises once", async () => {
    const createWorkout = vi.fn().mockResolvedValue({ id: "w1", items: [] });
    const add = vi.fn().mockResolvedValue(undefined);
    const deps = { activeWorkout: null, createWorkout, addExercises: add };
    expect(await Promise.all([startWorkoutFromPlan(plan, deps), startWorkoutFromPlan(plan, deps)])).toEqual(["w1", "w1"]);
    expect(add).toHaveBeenCalledTimes(1);
    await startWorkoutFromPlan(plan, deps);
    expect(createWorkout).toHaveBeenCalledTimes(2); // later starts are not held back
  });

  it("opens the workout in progress instead of creating another", async () => {
    const createWorkout = vi.fn();
    const id = await startWorkoutFromPlan(plan, { activeWorkout: { id: "w0", status: "DRAFT" }, createWorkout, addExercises });
    expect(id).toBe("w0");
    expect(createWorkout).not.toHaveBeenCalled();
  });

  it("starts a new one when the active workout is completed", async () => {
    const createWorkout = vi.fn().mockResolvedValue({ id: "w2" });
    expect(await startWorkoutFromPlan(plan, { activeWorkout: { id: "w0", status: "COMPLETED" }, createWorkout, addExercises })).toBe("w2");
  });
});

describe("startWorkoutFromPlan on a built-in plan (#402, ADR 058)", () => {
  const builtIn = { id: "b1", name: "FBW Mężczyzna - Trening A", shortName: "FBW A", creatorUserId: null, items: [] } as unknown as WorkoutPlan;

  it("copies the plan under its name and starts on the copy", async () => {
    const createWorkout = vi.fn().mockResolvedValue({ id: "w1" });
    const duplicatePlan = vi.fn().mockResolvedValue({ ...builtIn, id: "copy", creatorUserId: "u1" });
    await startWorkoutFromPlan(builtIn, { activeWorkout: null, createWorkout, addExercises, copy: { plans: [], userId: "u1", duplicatePlan } });
    expect(duplicatePlan).toHaveBeenCalledWith("b1", "FBW Mężczyzna - Trening A");
    expect(createWorkout.mock.calls[0][0]).toMatchObject({ workoutPlanId: "copy", workoutName: "FBW A" });
  });

  it("reuses the user's plan with that name; copies nothing while a workout is in progress", async () => {
    const createWorkout = vi.fn().mockResolvedValue({ id: "w1" });
    const duplicatePlan = vi.fn();
    const own = { ...builtIn, id: "own", creatorUserId: "u1" } as WorkoutPlan;
    await startWorkoutFromPlan(builtIn, { activeWorkout: null, createWorkout, addExercises, copy: { plans: [own], userId: "u1", duplicatePlan } });
    expect(createWorkout.mock.calls[0][0].workoutPlanId).toBe("own");
    expect(await startWorkoutFromPlan(builtIn, { activeWorkout: { id: "w9", status: "DRAFT" }, createWorkout, addExercises, copy: { plans: [], userId: "u1", duplicatePlan } })).toBe("w9");
    expect(duplicatePlan).not.toHaveBeenCalled();
  });

  const day = (id: string, dayName: string, dayOrder: number, over = {}) => ({ id, name: `FBW - ${dayName}`, creatorUserId: null, programId: "bp", programName: "FBW", dayName, dayOrder, items: [], ...over }) as unknown as WorkoutPlan;
  const duplicate = () => vi.fn(async (id: string, name: string, group?: object) => ({ id: `copy-${id}`, name, creatorUserId: "u1", dayName: name.slice(6), items: [], ...group }) as unknown as WorkoutPlan);

  it("a day of a plan with days: every day is copied into one plan, which becomes active when none is (ADR 076)", async () => {
    const createWorkout = vi.fn().mockResolvedValue({ id: "w1" });
    const duplicatePlan = duplicate();
    const setActivePlanKey = vi.fn().mockResolvedValue(undefined);
    const plans = [day("b", "B", 1), day("a", "A", 0)];
    await startWorkoutFromPlan(plans[1]!, { activeWorkout: null, createWorkout, addExercises, copy: { plans, userId: "u1", duplicatePlan, setActivePlanKey } });
    expect(duplicatePlan.mock.calls.map(([id, name]) => [id, name])).toEqual([["a", "FBW - A"], ["b", "FBW - B"]]);
    const groups = duplicatePlan.mock.calls.map(([, , g]) => (g as { programId: string }).programId);
    expect(groups[0]).toBe(groups[1]);
    expect(setActivePlanKey).toHaveBeenCalledExactlyOnceWith(groups[0]);
    expect(createWorkout.mock.calls[0][0].workoutPlanId).toBe("copy-a");
  });

  it("after a copy that broke off only the missing day is added; the user's active plan stays", async () => {
    const createWorkout = vi.fn().mockResolvedValue({ id: "w1" });
    const duplicatePlan = duplicate();
    const setActivePlanKey = vi.fn().mockResolvedValue(undefined);
    const own = day("own-a", "A", 0, { creatorUserId: "u1", programId: "mine" });
    const plans = [day("a", "A", 0), day("b", "B", 1), own, { ...plan, creatorUserId: "u1" }];
    await startWorkoutFromPlan(plans[0]!, { activeWorkout: null, createWorkout, addExercises, copy: { plans, userId: "u1", duplicatePlan, activePlanKey: "p1", setActivePlanKey } });
    expect(duplicatePlan).toHaveBeenCalledExactlyOnceWith("b", "FBW - B", { programId: "mine", programName: "FBW" });
    expect(createWorkout.mock.calls[0][0].workoutPlanId).toBe("own-a");
    expect(setActivePlanKey).not.toHaveBeenCalled();
  });
});
