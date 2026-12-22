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
    const params = { workoutId: "w1", elapsed: 60, workouts: [], pendingSetDelete: null, flushPendingSetDelete: vi.fn(), completeWorkout: vi.fn().mockResolvedValue(undefined), deleteExercise, onBack: vi.fn() };
    const { result, rerender } = renderHook((w: Workout) => useWorkoutCompletion({ ...params, workout: w }), { initialProps: workout(["temp_1", "temp_2"]) });
    await act(() => result.current.handleCompleteWorkout());
    expect(result.current.emptyExercises).toEqual([{ id: "temp_2", name: "Plank" }]);
    rerender(workout(["real-1", "real-2"]));
    await act(() => result.current.handleRemoveEmptyAndComplete());
    expect(deleteExercise).toHaveBeenCalledWith("temp_2");
    expect(result.current.summary?.exercises.map((e) => e.name)).toEqual(["Przysiad"]);
  });
});
