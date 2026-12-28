import { expect, it } from "vitest";
import type { AdminExercise } from "./adminApi";
import { mergeTargets } from "./mergeTargets";

const ex = (id: string, name: string, userId?: string, more: object = {}) =>
  ({ id, name, author: userId ? { userId, name: userId } : null, muscleGroups: [], workoutCount: 0, ...more }) as unknown as AdminExercise;

it("offers shared exercises and the person's own ones, never another person's or the exercise itself", () => {
  const double = ex("d", "Siady", "anna");
  expect(mergeTargets(double, [double, ex("g", "Przysiad"), ex("a", "Wykroki", "anna"), ex("b", "Siady", "jan")]).map((e) => e.id).sort()).toEqual(["a", "g"]);
  expect(mergeTargets(ex("g", "Przysiad"), [ex("a", "Przysiad", "anna"), ex("h", "Wykroki")]).map((e) => e.id)).toEqual(["h"]);
});

it("puts the most alike name first, whatever the word endings, then the same muscle", () => {
  const double = ex("d", "Wyciskanie hantli na ławce", "anna", { primaryMuscles: ["CHEST"] });
  const all = [ex("1", "Biceps"), ex("2", "Arnoldki", undefined, { primaryMuscles: ["CHEST"] }), ex("3", "Wyciskanie hantlami na ławce poziomej"), ex("4", "Wyciskanie sztangi")];
  expect(mergeTargets(double, all).map((e) => e.id)).toEqual(["3", "4", "2", "1"]);
});
