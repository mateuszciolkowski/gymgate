import { describe, expect, it } from "vitest";
import { mergeWeeklyGoals } from "./weeklyGoals.js";

describe("mergeWeeklyGoals (ADR 025)", () => {
  it("keeps a past week set by the other client when an older copy changes the current week", () => {
    // PWA set 4 in week 10; the app, offline since week 9, sets 2 in week 11 from its old list.
    const stored = [{ week: 1, goal: 3 }, { week: 10, goal: 4 }];
    const fromApp = [{ week: 1, goal: 3 }, { week: 11, goal: 2 }];
    expect(mergeWeeklyGoals(stored, fromApp)).toEqual([{ week: 1, goal: 3 }, { week: 10, goal: 4 }, { week: 11, goal: 2 }]);
  });

  it("the request's last entry wins for its week", () => {
    expect(mergeWeeklyGoals([{ week: 5, goal: 3 }], [{ week: 5, goal: 6 }])).toEqual([{ week: 5, goal: 6 }]);
  });

  it("takes weeks the server lacks from the request (goals adopted from a device) and drops later stored weeks", () => {
    expect(mergeWeeklyGoals(null, [{ week: 2, goal: 3 }, { week: 7, goal: 5 }])).toEqual([{ week: 2, goal: 3 }, { week: 7, goal: 5 }]);
    expect(mergeWeeklyGoals([{ week: 9, goal: 2 }], [{ week: 7, goal: 5 }])).toEqual([{ week: 7, goal: 5 }]);
  });
});
