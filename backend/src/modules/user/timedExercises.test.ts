import { describe, expect, it } from "vitest";
import { MAX_TIMED_EXERCISES, mergeTimedExercise } from "./timedExercises.js";

describe("mergeTimedExercise (ADR 128)", () => {
  it("changes one exercise and keeps the others", () => {
    expect(mergeTimedExercise(null, { exerciseId: "a", timed: true })).toEqual({ a: true });
    expect(mergeTimedExercise({ a: true, b: false }, { exerciseId: "a", timed: false })).toEqual({ a: false, b: false });
  });

  it("drops the oldest choice above the limit", () => {
    const full = Object.fromEntries(Array.from({ length: MAX_TIMED_EXERCISES }, (_, i) => [`e${i}`, true]));
    const merged = mergeTimedExercise(full, { exerciseId: "new", timed: true });
    expect(Object.keys(merged)).toHaveLength(MAX_TIMED_EXERCISES);
    expect(merged).toHaveProperty("new");
    expect(merged).not.toHaveProperty("e0");
  });
});
