import type { Workout } from "@/domain/types";
import { recordText, repsSeries, trainedExercises } from "./trainedExercises";

const workout = (id: string, items: [string, string | null, [number, number][]][]) =>
  ({
    id, status: "COMPLETED", workoutDate: `2026-12-${id}T10:00:00.000Z`, createdAt: `2026-12-${id}T10:00:00.000Z`,
    items: items.map(([ex, equipment, sets], orderInWorkout) => ({
      id: `${id}-${ex}`, exerciseId: ex, orderInWorkout, exercise: { id: ex, name: `Ćw ${ex}`, equipment, muscleGroups: [] },
      sets: sets.map(([weight, repetitions], n) => ({ id: `${id}-${ex}-${n}`, setNumber: n + 1, weight: String(weight), repetitions })),
    })),
  }) as unknown as Workout;
// Newest first, as the server sends them.
const workouts = [
  workout("20", [["pull", "BODYWEIGHT", [[0, 12], [0, 9]]], ["empty", null, []]]),
  workout("10", [["bench", "BARBELL", [[100, 5], [100, 8], [90, 10]]], ["pull", "BODYWEIGHT", [[10, 5], [0, 14]]], ["plank", "OTHER", [[0, 3]]]]),
];

it("lists exercises with sets, the most recently trained first", () => {
  expect(trainedExercises(workouts).map((e) => e.id)).toEqual(["pull", "bench", "plank"]);
});

it("a record is weight and reps, added load, or reps alone", () => {
  const [pull, bench, plank] = trainedExercises(workouts);
  expect(recordText(workouts, bench!)).toBe("100 kg × 8"); // the most reps at that weight, like the own statistics (ADR 183)
  expect(recordText(workouts, pull!)).toBe("+10 kg × 5");
  expect(recordText(workouts, plank!)).toBe("3 powt.");
});

it("the reps chart takes the best set of each workout, oldest first", () => {
  expect(repsSeries(workouts, "pull").map((p) => p.value)).toEqual([14, 12]);
});

it("an exercise done for time last shows its longest time (ADR 128)", () => {
  const timed = (id: string, durationSeconds: number) => {
    const w = workout(id, [["plank", "BODYWEIGHT", [[0, 0]]]]);
    w.items[0]!.sets[0]!.durationSeconds = durationSeconds;
    return w;
  };
  const history = [timed("22", 45), timed("21", 60), ...workouts];
  const plank = trainedExercises(history).find((e) => e.id === "plank")!;
  expect(plank.timed).toBe(true);
  expect(recordText(history, plank)).toBe("1:00");
});
