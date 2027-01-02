import { expect, it } from "vitest";
import { localExerciseStats } from "./strengthMetrics";

const workout = (day: string, sets: [number, number][]) => ({
  id: day,
  status: "COMPLETED",
  workoutDate: `2026-01-${day}T10:00:00.000Z`,
  createdAt: `2026-01-${day}T10:00:00.000Z`,
  items: [{ exerciseId: "e", sets: sets.map(([weight, repetitions], i) => ({ weight, repetitions, setNumber: i + 1 })) }],
});

it("at the same weight the set and the workout with more reps win (ADR 183)", () => {
  expect(localExerciseStats([workout("01", [[100, 3]]), workout("08", [[100, 4], [100, 6]]), workout("15", [[90, 5], [90, 8]])], "e")).toMatchObject({ maxWeight: 100, maxWeightReps: 6, lastWeight: 90, lastReps: 8 });
});
