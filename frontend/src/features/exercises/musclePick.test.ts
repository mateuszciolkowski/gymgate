import { describe, expect, it } from "vitest";
import { familyVersions, muscleFilterLabel, musclePayload, togglePart } from "./musclePick";

describe("musclePick (ADR 029)", () => {
  it("a body part toggles all of its muscles, keeping the order of picking", () => {
    expect(togglePart(["BICEPS"], "SHOULDERS")).toEqual(["BICEPS", "FRONT_DELTS", "SIDE_DELTS", "REAR_DELTS"]);
    expect(togglePart(["SIDE_DELTS"], "SHOULDERS")).toEqual(["SIDE_DELTS", "FRONT_DELTS", "REAR_DELTS"]);
    expect(togglePart(["FRONT_DELTS", "SIDE_DELTS", "REAR_DELTS", "BICEPS"], "SHOULDERS")).toEqual(["BICEPS"]);
  });

  it("filter label: none, exactly one part, else a count", () => {
    expect(muscleFilterLabel([])).toBe("Partia");
    expect(muscleFilterLabel(["REAR_DELTS", "FRONT_DELTS", "SIDE_DELTS"])).toBe("Partia: Barki");
    expect(muscleFilterLabel(["BICEPS_LONG", "BICEPS_SHORT", "BRACHIALIS"])).toBe("Partia: Biceps");
    expect(muscleFilterLabel(["NECK"])).toBe("Partia: Kark");
    expect(muscleFilterLabel(["FRONT_DELTS"])).toBe("Mięśnie: 1");
    expect(muscleFilterLabel(["SOLEUS", "NECK"])).toBe("Mięśnie: 2");
  });

  it("family versions: same non-null family, visible, not itself", () => {
    const all = [
      { id: "a", familyId: "f" },
      { id: "b", familyId: "f" },
      { id: "c", familyId: "f", creator: { id: "someone" } },
      { id: "d", familyId: null },
    ];
    expect(familyVersions(all, all[0], "me").map((e) => e.id)).toEqual(["b"]);
    expect(familyVersions(all, all[3], "me")).toEqual([]);
  });

  it("the save payload carries the derived legacy groups", () => {
    expect(musclePayload(["UPPER_CHEST", "FRONT_DELTS", "TRICEPS"], ["FRONT_DELTS"], "CABLE")).toEqual({
      muscles: ["UPPER_CHEST", "FRONT_DELTS", "TRICEPS"],
      primaryMuscles: ["FRONT_DELTS"],
      equipment: "CABLE",
      muscleGroups: ["CHEST", "SHOULDERS", "TRICEPS"],
      primaryMuscleGroups: ["SHOULDERS"],
    });
  });
});
