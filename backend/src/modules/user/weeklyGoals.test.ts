import { describe, expect, it } from "vitest";
import { mergeWeeklyGoals } from "./weeklyGoals.js";

describe("mergeWeeklyGoals (ADR 026)", () => {
  it("keeps a past week set by the other client when an older copy changes the current week", () => {
    // PWA set 4 in week 10; the app, offline since week 9, sets 2 in week 11 from its old list.
    const stored = [{ week: 1, goal: 3 }, { week: 10, goal: 4 }];
    const fromApp = [{ week: 1, goal: 3 }, { week: 11, goal: 2 }];
    expect(mergeWeeklyGoals(stored, fromApp)).toEqual([{ week: 1, goal: 3 }, { week: 10, goal: 4 }, { week: 11, goal: 2 }]);
  });

  it("the request's last entry wins for its week", () => {
    expect(mergeWeeklyGoals([{ week: 5, goal: 3 }], [{ week: 5, goal: 6 }])).toEqual([{ week: 5, goal: 6 }]);
  });

  it("takes weeks the server lacks from the request (goals adopted from a device)", () => {
    expect(mergeWeeklyGoals(null, [{ week: 2, goal: 3 }, { week: 7, goal: 5 }])).toEqual([{ week: 2, goal: 3 }, { week: 7, goal: 5 }]);
  });

  it("a late offline push keeps a later week set by the other client", () => {
    // App offline in week 10 sets 2; PWA sets 4 in week 11; the app's op reaches the server in week 12.
    const stored = [{ week: 1, goal: 3 }, { week: 11, goal: 4 }];
    expect(mergeWeeklyGoals(stored, [{ week: 1, goal: 3 }, { week: 10, goal: 2 }])).toEqual([
      { week: 1, goal: 3 },
      { week: 10, goal: 2 },
      { week: 11, goal: 4 },
    ]);
  });

  it("going back to last week's goal needs this week's entry in the request", () => {
    const stored = [{ week: 1, goal: 3 }, { week: 10, goal: 2 }];
    expect(mergeWeeklyGoals(stored, [{ week: 1, goal: 3 }, { week: 10, goal: 3 }])).toEqual([{ week: 1, goal: 3 }, { week: 10, goal: 3 }]);
    // A list without it says nothing about week 10: it looks like an older copy, so the stored goal stays.
    expect(mergeWeeklyGoals(stored, [{ week: 1, goal: 3 }])).toEqual(stored);
  });
});
