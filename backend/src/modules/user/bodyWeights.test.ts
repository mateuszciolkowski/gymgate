import { describe, expect, it } from "vitest";
import { MAX_BODY_WEIGHTS, mergeBodyWeight } from "./bodyWeights.js";

describe("mergeBodyWeight (ADR 038)", () => {
  it("adds a day and keeps the log ordered by date", () => {
    expect(mergeBodyWeight([{ date: "2026-12-10", kg: 80 }], { date: "2026-12-01", kg: 81.5 })).toEqual([
      { date: "2026-12-01", kg: 81.5 },
      { date: "2026-12-10", kg: 80 },
    ]);
  });

  it("replaces the entry of the same day", () => {
    expect(mergeBodyWeight([{ date: "2026-12-10", kg: 80 }], { date: "2026-12-10", kg: 79.4 })).toEqual([{ date: "2026-12-10", kg: 79.4 }]);
  });

  it("null removes only that day", () => {
    const stored = [{ date: "2026-12-01", kg: 81 }, { date: "2026-12-10", kg: 80 }];
    expect(mergeBodyWeight(stored, { date: "2026-12-01", kg: null })).toEqual([{ date: "2026-12-10", kg: 80 }]);
    expect(mergeBodyWeight(null, { date: "2026-12-01", kg: null })).toEqual([]);
  });

  it("two devices logging different days offline keep both", () => {
    const afterPwa = mergeBodyWeight(null, { date: "2026-12-10", kg: 80 });
    expect(mergeBodyWeight(afterPwa, { date: "2026-12-11", kg: 79.8 })).toHaveLength(2);
  });

  it("keeps at most the newest MAX_BODY_WEIGHTS days", () => {
    const day = (i: number) => new Date(Date.UTC(2000, 0, 1 + i)).toISOString().slice(0, 10);
    const stored = Array.from({ length: MAX_BODY_WEIGHTS }, (_, i) => ({ date: day(i), kg: 80 }));
    const merged = mergeBodyWeight(stored, { date: day(MAX_BODY_WEIGHTS), kg: 81 });
    expect(merged).toHaveLength(MAX_BODY_WEIGHTS);
    expect(merged[0]!.date).toBe(day(1));
    expect(merged.at(-1)).toEqual({ date: day(MAX_BODY_WEIGHTS), kg: 81 });
  });
});
