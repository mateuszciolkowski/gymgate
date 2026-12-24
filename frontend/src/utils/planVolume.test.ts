import { describe, expect, it } from "vitest";
import { dayMinutes, lateCompound, plannedSets, planVolume, secondsPerSet } from "./planVolume";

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

describe("time of a day", () => {
  const w = (seconds: number, sets: number, day = 1) =>
    ({ status: "COMPLETED", workoutDate: `2026-12-0${day}`, durationSeconds: seconds, items: [{ sets: Array(sets).fill({}) }] }) as never;

  it("is 3 minutes a set until three workouts tell the user's pace", () => {
    expect(secondsPerSet([w(1200, 10), w(1200, 10)])).toBe(180);
    expect(secondsPerSet([w(1200, 10), w(1500, 10), w(2000, 10)])).toBe(150);
  });

  it("ignores a workout left open for hours", () => {
    expect(secondsPerSet([w(1200, 10), w(1200, 10), w(90000, 10)])).toBe(180);
  });

  it("rounds to 5 minutes", () => {
    expect(dayMinutes(20, 180)).toBe(60);
    expect(dayMinutes(0, 180)).toBe(0);
    expect(dayMinutes(1, 60)).toBe(5);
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
