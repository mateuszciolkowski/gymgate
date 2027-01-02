import { describe, expect, it } from "vitest";
import {
  EMPTY_PLAN_DRAFT,
  MAX_PLAN_EXERCISES,
  addAlternative,
  alternativesPayload,
  appendExercise,
  dropIndex,
  dropPlanItem,
  draftFromPlan,
  linkPlanItemWith,
  movePlanItem,
  planLinkChoices,
  normalizePlanItems,
  removeAlternative,
  supersetGroupsPayload,
  unlinkPlanItem,
  type PlanDraft,
} from "./planDraft";
import type { WorkoutPlan } from "@/types";

const bench = { id: "bench", name: "Wyciskanie", muscleGroups: ["CHEST"] };

function makePlan(overrides: Partial<WorkoutPlan> = {}): WorkoutPlan {
  return {
    id: "p1",
    name: "FBW",
    shortName: null,
    creatorUserId: "u1",
    isPublic: true,
    isFavorite: false,
    createdAt: "",
    updatedAt: "",
    items: [
      { id: "i2", planId: "p1", exerciseId: "squat", orderInPlan: 1, exercise: { id: "squat", name: "Przysiad", muscleGroups: ["LEGS"] } },
      { id: "i1", planId: "p1", exerciseId: "bench", orderInPlan: 0, exercise: bench },
    ],
    ...overrides,
  } as WorkoutPlan;
}

describe("draftFromPlan", () => {
  it("returns an empty draft for no plan", () => {
    expect(draftFromPlan(null)).toEqual(EMPTY_PLAN_DRAFT);
  });

  it("maps fields and sorts items by orderInPlan", () => {
    const draft = draftFromPlan(makePlan());
    expect(draft.name).toBe("FBW");
    expect(draft.shortName).toBe("");
    expect(draft.isPublic).toBe(false); // a public own plan turns private on save (#403)
    expect(draft.isGlobal).toBe(false);
    expect(draft.items.map((i) => i.exerciseId)).toEqual(["bench", "squat"]);
  });

  it("marks built-in plans (creatorUserId null) as global", () => {
    expect(draftFromPlan(makePlan({ creatorUserId: null })).isGlobal).toBe(true);
  });
});

describe("appendExercise", () => {
  const base: PlanDraft = { ...EMPTY_PLAN_DRAFT, name: "Moj plan" };

  it("appends the exercise and keeps other draft fields (unsaved edits survive)", () => {
    const next = appendExercise(base, bench);
    expect(next.name).toBe("Moj plan");
    expect(next.items).toEqual([{ exerciseId: "bench", name: "Wyciskanie", muscleGroups: ["CHEST"] }]);
  });

  it("does not mutate the input draft", () => {
    appendExercise(base, bench);
    expect(base.items).toEqual([]);
  });

  it("ignores duplicates", () => {
    const once = appendExercise(base, bench);
    expect(appendExercise(once, bench)).toBe(once);
  });

  it("ignores additions over the 50-exercise cap", () => {
    const full: PlanDraft = {
      ...base,
      items: Array.from({ length: MAX_PLAN_EXERCISES }, (_, i) => ({
        exerciseId: `e${i}`,
        name: `E${i}`,
        muscleGroups: [],
      })),
    };
    expect(appendExercise(full, bench)).toBe(full);
  });
});

describe("plan alternatives (#295)", () => {
  const items = [
    { exerciseId: "bench", name: "Wyciskanie", muscleGroups: [] },
    { exerciseId: "squat", name: "Przysiad", muscleGroups: [], alternativeExerciseIds: ["legpress"] },
  ];

  it("draftFromPlan keeps the plan's alternatives", () => {
    const plan = makePlan();
    plan.items[0].alternativeExerciseIds = ["legpress"];
    expect(draftFromPlan(plan).items.find((i) => i.exerciseId === "squat")?.alternativeExerciseIds).toEqual(["legpress"]);
  });

  it("adds up to 2, never the exercise itself or a duplicate", () => {
    let next = addAlternative(items, "bench", "bench");
    expect(next[0].alternativeExerciseIds).toBeUndefined();
    next = addAlternative(next, "bench", "dbpress");
    next = addAlternative(next, "bench", "dbpress");
    next = addAlternative(next, "bench", "machine");
    next = addAlternative(next, "bench", "pushup");
    expect(next[0].alternativeExerciseIds).toEqual(["dbpress", "machine"]);
    expect(next[1]).toBe(items[1]);
  });

  it("removes one alternative", () => {
    expect(removeAlternative(items, "squat", "legpress")[1].alternativeExerciseIds).toEqual([]);
  });

  it("payload lists every plan exercise and drops unknown ids", () => {
    const withGone = addAlternative(items, "squat", "deleted");
    expect(alternativesPayload(withGone, (id) => id !== "deleted")).toEqual({ bench: [], squat: ["legpress"] });
  });
});

describe("plan supersets (#341)", () => {
  const row = (exerciseId: string, supersetGroup: string | null = null) => ({ exerciseId, name: exerciseId, muscleGroups: [], supersetGroup });
  const rows = [row("a"), row("b"), row("c")];

  it("pairs with any exercise, the partner follows right after, and unlinks", () => {
    expect(planLinkChoices(rows, 0)).toEqual([1, 2]);
    const linked = linkPlanItemWith(rows, 0, 2, "g1");
    expect(linked.map((i) => [i.exerciseId, i.supersetGroup])).toEqual([["a", "g1"], ["c", "g1"], ["b", null]]);
    expect(planLinkChoices(linked, 0)).toEqual([]); // already in a pair
    expect(planLinkChoices(linked, 2)).toEqual([]); // nobody unpaired left
    expect(unlinkPlanItem(linked, 1).map((i) => i.supersetGroup)).toEqual([null, null, null]);
  });

  it("moves a pair as one block keeping A1/A2", () => {
    const four = [row("a", "g"), row("b", "g"), row("c"), row("d")];
    expect(movePlanItem(four, 1, 3).map((i) => i.exerciseId)).toEqual(["c", "d", "a", "b"]);
    expect(movePlanItem(four, 1, 3).map((i) => i.supersetGroup)).toEqual([null, null, "g", "g"]);
    expect(movePlanItem(four, 3, 0).map((i) => i.exerciseId)).toEqual(["d", "a", "b", "c"]);
  });

  it("the payload holds only valid pairs: a reorder that split one drops it", () => {
    expect(supersetGroupsPayload(linkPlanItemWith(rows, 0, 1, "g1"))).toEqual({ a: "g1", b: "g1" });
    const split = [row("a", "g1"), row("c"), row("b", "g1")];
    expect(supersetGroupsPayload(split)).toEqual({});
    expect(supersetGroupsPayload(rows)).toEqual({});
  });

  it("draftFromPlan carries the group of a plan item", () => {
    const plan = {
      name: "P", shortName: null, isPublic: false, creatorUserId: "1",
      items: [{ id: "i1", planId: "p", exerciseId: "a", orderInPlan: 1, supersetGroup: "g1", exercise: { id: "a", name: "A", muscleGroups: [] } }],
    } as unknown as WorkoutPlan;
    expect(draftFromPlan(plan).items[0].supersetGroup).toBe("g1");
  });
});

describe("normalizePlanItems (#341)", () => {
  const row = (exerciseId: string, supersetGroup: string | null = null) => ({ exerciseId, name: exerciseId, muscleGroups: [], supersetGroup });
  it("keeps neighbours paired and drops a pair a reorder or removal split", () => {
    const paired = [row("a", "g"), row("b", "g"), row("c")];
    expect(normalizePlanItems(paired)).toBe(paired);
    expect(normalizePlanItems([row("a", "g"), row("c"), row("b", "g")]).map((i) => i.supersetGroup)).toEqual([null, null, null]);
    expect(normalizePlanItems([row("a", "g"), row("c")]).map((i) => i.supersetGroup)).toEqual([null, null]);
  });
});

describe("dragging into a day (D-232)", () => {
  const row = (exerciseId: string, supersetGroup: string | null = null) => ({ exerciseId, name: exerciseId, muscleGroups: [], supersetGroup });
  const items = [row("a"), row("b", "g"), row("c", "g"), row("d")];

  it("goes above or below the row under the pointer, never between two of a pair", () => {
    expect(dropIndex(items, "a", false)).toBe(0);
    expect(dropIndex(items, "a", true)).toBe(1);
    expect(dropIndex(items, "b", false)).toBe(1);
    expect(dropIndex(items, "b", true)).toBe(3);
    expect(dropIndex([], "plan-drop", false)).toBe(0);
  });

  it("puts the exercise there and keeps the pair", () => {
    const draft = { ...EMPTY_PLAN_DRAFT, items };
    const next = appendExercise(draft, { id: "x", name: "x", muscleGroups: [] }, 1).items;
    expect(next.map((i) => [i.exerciseId, i.supersetGroup ?? null])).toEqual([["a", null], ["x", null], ["b", "g"], ["c", "g"], ["d", null]]);
  });

  it("a row dropped where it was changes nothing", () => {
    expect(dropPlanItem(items, "a", "a")).toBe(items);
    expect(dropPlanItem(items, "d", "a").map((i) => i.exerciseId)).toEqual(["d", "a", "b", "c"]);
  });
});
