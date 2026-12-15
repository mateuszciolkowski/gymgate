import { workoutDateIso } from "./newWorkout";

describe("workoutDateIso", () => {
  it("combines the chosen day with the current hour and minute", () => {
    const iso = workoutDateIso(new Date(2026, 0, 5), new Date(2026, 10, 15, 16, 21));
    expect(new Date(iso).getTime()).toBe(new Date(2026, 0, 5, 16, 21).getTime());
  });
});
