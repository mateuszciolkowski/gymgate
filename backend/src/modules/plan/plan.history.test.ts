import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { appendEdit, MAX_PLAN_EDITS, toSnapshot, workoutPlanVersionOf } from "./plan.history.js";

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

  it("appendEdit logs a change of the exercise list only, seeded with the version's starting list (ADR 069)", () => {
    const ex = (...ids: string[]) => ids.map((id) => ({ exerciseId: id, name: id }));
    const start = new Date("2026-12-01T10:00:00Z");
    const t1 = new Date("2026-12-02T10:00:00Z");
    const t2 = new Date("2026-12-03T10:00:00Z");
    expect(appendEdit(null, ex("a", "b"), ex("a", "b"), start, t1)).toBeNull();
    const first = appendEdit(null, ex("a", "b"), ex("b", "a"), start, t1);
    expect(first).toEqual([
      { at: start.toISOString(), exercises: ex("a", "b") },
      { at: t1.toISOString(), exercises: ex("b", "a") },
    ]);
    expect(appendEdit(first, ex("b", "a"), ex("b", "a"), start, t2)).toEqual(first);
    expect(appendEdit(first, ex("b", "a"), ex("b"), start, t2)?.map((e) => e.exercises.length)).toEqual([2, 2, 1]);
    const long = Array.from({ length: MAX_PLAN_EDITS }, (_, i) => ({ at: t1.toISOString(), exercises: ex(String(i)) }));
    expect(appendEdit(long, ex("x"), ex("y"), start, t2)).toHaveLength(MAX_PLAN_EDITS);
  });
});
