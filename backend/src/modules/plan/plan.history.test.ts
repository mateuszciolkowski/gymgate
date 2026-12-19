import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { toSnapshot, workoutPlanVersionOf } from "./plan.history.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const plan = (exerciseIds: string[]) => ({
  name: "Push",
  shortName: null,
  isPublic: false,
  // reversed on purpose: toSnapshot must sort by orderInPlan
  items: exerciseIds
    .map((id, i) => ({ exerciseId: id, orderInPlan: i, exercise: { name: `name-${id}` } }))
    .reverse(),
});

describe("plan history", () => {
  it("toSnapshot orders exercises by orderInPlan and copies names", () => {
    expect(toSnapshot(plan(["a", "b"])).exercises).toEqual([
      { exerciseId: "a", name: "name-a" },
      { exerciseId: "b", name: "name-b" },
    ]);
  });

  it("workoutPlanVersionOf matches shared/parity/planWorkoutVersion.json", () => {
    const f = JSON.parse(readFileSync(join(__dirname, "../../../../shared/parity/planWorkoutVersion.json"), "utf8"));
    for (const c of f.cases) expect([c.name, workoutPlanVersionOf(c.workout, c.versions)]).toEqual([c.name, c.expected]);
  });
});
