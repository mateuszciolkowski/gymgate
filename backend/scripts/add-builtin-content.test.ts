import { describe, expect, it } from "vitest";
import { unexpectedChanges } from "./add-builtin-content.js";

describe("unexpectedChanges", () => {
  const before = new Map([["workouts:1", "a"], ["workout_plans:2", "b"]]);

  it("accepts identical rows, new rows and allowed changes", () => {
    const after = new Map([["workouts:1", "a"], ["workout_plans:2", "changed"], ["workouts:9", "new"]]);
    expect(unexpectedChanges(before, after, new Set(["workout_plans:2"]))).toEqual([]);
  });

  it("reports a changed and a missing row", () => {
    expect(unexpectedChanges(before, new Map([["workouts:1", "x"]]), new Set())).toEqual(["workouts:1 changed", "workout_plans:2 is gone"]);
  });
});
