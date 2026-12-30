// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Workout } from "@/types";
import { useWorkoutCompletion } from "./useWorkoutCompletion";

const workout = (ids: [string, string]) =>
  ({
    id: "w1",
    items: [
      { id: ids[0], exerciseId: "e1", orderInWorkout: 1, exercise: { name: "Przysiad", muscleGroups: [] }, sets: [{ id: "s1", setNumber: 1, weight: "50", repetitions: 5 }] },
      { id: ids[1], exerciseId: "e2", orderInWorkout: 2, exercise: { name: "Plank", muscleGroups: [] }, sets: [] },
    ],
  }) as unknown as Workout;

describe("useWorkoutCompletion", () => {
  it("'Usuń puste i zakończ': the summary has no empty exercises, also when a sync replaced the temporary ids meanwhile", async () => {
    const deleteExercise = vi.fn().mockResolvedValue(undefined);
    const params = { place: { home: null, machineGym: {} }, elapsed: 60, workouts: [], pendingSetDelete: null, flushPendingSetDelete: vi.fn(), completeWorkout: vi.fn().mockResolvedValue(undefined), reopenWorkout: vi.fn(), deleteExercise, onBack: vi.fn() };
    const { result, rerender } = renderHook((w: Workout) => useWorkoutCompletion({ ...params, workout: w }), { initialProps: workout(["temp_1", "temp_2"]) });
    await act(() => result.current.handleCompleteWorkout());
    expect(result.current.emptyExercises).toEqual([{ id: "temp_2", name: "Plank" }]);
    rerender(workout(["real-1", "real-2"]));
    await act(() => result.current.handleRemoveEmptyAndComplete());
    expect(deleteExercise).toHaveBeenCalledWith("temp_2");
    expect(result.current.summary?.exercises.map((e) => e.name)).toEqual(["Przysiad"]);
  });

  const setup = (over: object = {}) => {
    const params = { place: { home: null, machineGym: {} }, elapsed: 60, workouts: [], pendingSetDelete: null, flushPendingSetDelete: vi.fn(), completeWorkout: vi.fn().mockResolvedValue(undefined), reopenWorkout: vi.fn().mockResolvedValue(undefined), deleteExercise: vi.fn(), onBack: vi.fn() };
    const full = workout(["a", "b"]);
    const done = { ...full, items: full.items.slice(0, 1) };
    return { ...params, ...renderHook(() => useWorkoutCompletion({ ...params, workout: done, ...over })) };
  };

  it("asks about the rest of the plan first; confirming finishes, going back does not (ADR 089)", async () => {
    const { result, completeWorkout } = setup();
    await act(() => result.current.handleCompleteWorkout("Do końca planu: 6 ćwiczeń."));
    expect(result.current.question).toBe("Do końca planu: 6 ćwiczeń.");
    act(() => result.current.closeQuestion());
    expect(completeWorkout).not.toHaveBeenCalled();
    await act(() => result.current.handleCompleteWorkout("Do końca planu: 6 ćwiczeń."));
    await act(() => result.current.handleCompleteWorkout());
    expect(completeWorkout).toHaveBeenCalledTimes(1);
    expect(result.current.question).toBeNull();
    expect(result.current.summary).not.toBeNull();
  });

  it("exercises without sets: their sheet is the only question (ADR 089)", async () => {
    const { result } = setup({ workout: workout(["a", "b"]) });
    await act(() => result.current.handleCompleteWorkout("Do końca planu: 1 ćwiczenie."));
    expect(result.current.question).toBeNull();
    expect(result.current.emptyExercises).toHaveLength(1);
  });

  it("'Wróć do treningu' reopens and closes the summary; when it fails the summary stays (ADR 089)", async () => {
    const { result, reopenWorkout, onBack } = setup();
    await act(() => result.current.handleCompleteWorkout());
    reopenWorkout.mockRejectedValueOnce(new Error("x"));
    await act(() => result.current.handleReopen());
    expect(result.current.summary).not.toBeNull();
    await act(() => result.current.handleReopen());
    expect(result.current.summary).toBeNull();
    expect(onBack).not.toHaveBeenCalled();
  });
});
