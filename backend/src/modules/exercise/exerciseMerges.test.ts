import { expect, it } from "vitest";
import { mapExerciseIds } from "./exerciseMerges.js";

const swap = (id: string) => (id === "old" ? "new" : id);

it("changes only fields that name an exercise", () => {
  const body = { id: "old", exerciseId: "old", notes: "old", ops: [{ exerciseId: "x" }, { exerciseId: "old", set: { weight: 80 } }], at: null };
  expect(mapExerciseIds(body, swap)).toEqual({ id: "old", exerciseId: "new", notes: "old", ops: [{ exerciseId: "x" }, { exerciseId: "new", set: { weight: 80 } }], at: null });
});

it("keeps a plan's own settings when only the old exercise is in it", () => {
  const body = { exerciseIds: ["old", "x"], alternatives: { old: ["y"], x: ["old", "new"] }, supersetGroups: { old: "g", x: "g" } };
  expect(mapExerciseIds(body, swap)).toEqual({ exerciseIds: ["new", "x"], alternatives: { new: ["y"], x: ["new"] }, supersetGroups: { new: "g", x: "g" } });
});

it("with both in the plan keeps the right one once, with its own settings and superset", () => {
  const body = { exerciseIds: ["new", "z", "old", "x"], alternatives: { old: ["y"], new: ["old", "x"] }, supersetGroups: { new: "a", z: "a", old: "b", x: "b" } };
  expect(mapExerciseIds(body, swap)).toEqual({ exerciseIds: ["new", "z", "x"], alternatives: { new: ["x"] }, supersetGroups: { new: "a", z: "a" } });
});
