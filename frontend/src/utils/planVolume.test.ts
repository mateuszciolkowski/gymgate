import { describe, expect, it } from "vitest";
import { lateCompound, plannedSets, planVolume } from "./planVolume";

const bench = { id: "bench", muscleGroups: ["CHEST", "TRICEPS"], primaryMuscles: ["CHEST"], muscles: ["CHEST", "TRICEPS_LONG"], compound: true };
const fly = { id: "fly", muscleGroups: ["CHEST"], primaryMuscles: ["CHEST"], muscles: ["CHEST"], compound: false };
const curl = { id: "curl", muscleGroups: ["BICEPS"], primaryMuscles: ["BICEPS_LONG"], muscles: ["BICEPS_LONG"], compound: false };
const targets = { defaultSets: 3, sets: { bench: 4 } };
const row = (rows: ReturnType<typeof planVolume>, part: string) => rows.find((r) => r.part === part);

describe("planVolume", () => {
  it("counts the user's planned sets, a helping part as half, and the days a part is trained directly", () => {
    const rows = planVolume([[bench, fly], [bench]], targets);
    expect(row(rows, "CHEST")).toEqual({ part: "CHEST", sets: 11, days: 2 });
    expect(row(rows, "TRICEPS")).toEqual({ part: "TRICEPS", sets: 4, days: 0 });
    expect(plannedSets([bench, fly], targets)).toBe(7);
  });

  it("keeps a missing main part with 0, and leaves out rare parts the plan does not train", () => {
    const rows = planVolume([[curl]], targets);
    expect(row(rows, "CALVES")).toEqual({ part: "CALVES", sets: 0, days: 0 });
    expect(row(rows, "NECK")).toBeUndefined();
  });
});

describe("lateCompound", () => {
  it("finds a multi-joint exercise behind an isolation of the same part", () => {
    expect(lateCompound([fly, bench])).toEqual({ compound: bench, after: fly });
  });
  it("says nothing for the right order or different parts", () => {
    expect(lateCompound([bench, fly])).toBeNull();
    expect(lateCompound([curl, bench])).toBeNull();
  });
});
