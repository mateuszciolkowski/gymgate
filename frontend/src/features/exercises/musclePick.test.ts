import { describe, expect, it } from "vitest";
import { familyVersions, partFilters, musclePayload, togglePart } from "./musclePick";

describe("musclePick (ADR 029)", () => {
  it("a body part toggles all of its muscles, keeping the order of picking", () => {
    expect(togglePart(["BICEPS"], "SHOULDERS")).toEqual(["BICEPS", "FRONT_DELTS", "SIDE_DELTS", "REAR_DELTS"]);
    expect(togglePart(["SIDE_DELTS"], "SHOULDERS")).toEqual(["SIDE_DELTS", "FRONT_DELTS", "REAR_DELTS"]);
    expect(togglePart(["FRONT_DELTS", "SIDE_DELTS", "REAR_DELTS", "BICEPS"], "SHOULDERS")).toEqual(["BICEPS"]);
  });

  it("one filter per body part: whole, one muscle or a count (ADR 170)", () => {
    const labels = (picked: string[]) => partFilters(picked).map((f) => f.label);
    expect(labels([])).toEqual([]);
    expect(labels(["REAR_DELTS", "FRONT_DELTS", "SIDE_DELTS", "NECK"])).toEqual(["Barki", "Kark"]);
    expect(labels(["FRONT_DELTS", "SOLEUS", "TIBIALIS"])).toEqual(["Barki: Przód barków", "Łydki · 2"]);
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
