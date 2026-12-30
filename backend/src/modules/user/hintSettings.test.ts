import { describe, expect, it } from "vitest";
import { MAX_HINT_EXERCISES, mergeHintSettings } from "./hintSettings.js";

describe("mergeHintSettings (ADR 149)", () => {
  it("changes only what the client sent", () => {
    const stored = mergeHintSettings(null, { enabled: true, pace: "often", sets: { a: 4 }, muted: { b: true } });
    expect(mergeHintSettings(stored, { pace: "sure", sets: { c: 2 } })).toEqual({ enabled: true, pace: "sure", sets: { a: 4, c: 2 }, muted: { b: true } });
  });

  it("takes an exercise's own choice away, and keeps null as the common range", () => {
    const stored = { ranges: { a: { repMin: 5, repMax: 8 } }, sets: { a: 4 }, muted: { a: true, b: true }, commonRange: { repMin: 4, repMax: 6 } };
    expect(mergeHintSettings(stored, { ranges: { a: null }, sets: { a: null }, muted: { a: false }, commonRange: null })).toEqual({ ranges: {}, sets: {}, muted: { b: true }, commonRange: null });
  });

  it("drops the oldest choice above the limit", () => {
    const sets = Object.fromEntries(Array.from({ length: MAX_HINT_EXERCISES }, (_, i) => [`e${i}`, 3]));
    const merged = mergeHintSettings({ sets }, { sets: { new: 4 } }).sets as object;
    expect(Object.keys(merged)).toHaveLength(MAX_HINT_EXERCISES);
    expect(merged).toHaveProperty("new");
    expect(merged).not.toHaveProperty("e0");
  });
});
