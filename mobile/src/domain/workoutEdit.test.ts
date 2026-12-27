import { abandonedDurationSeconds } from "./workoutTimer";
import { durationBetween, hhmm, initialTimes, movedWorkoutDate } from "./workoutEdit";

describe("workout edit times", () => {
  it("wraps over midnight", () => {
    expect(durationBetween("10:00", "11:30")).toBe(5400);
    expect(durationBetween("23:00", "01:00")).toBe(7200);
    expect(durationBetween("12:00", "12:00")).toBe(0);
  });
  it("initial times: without a start 12:00 / 13:00, without a duration the end is the start", () => {
    expect(initialTimes(undefined, null)).toEqual({ start: "12:00", end: "13:00" });
    const created = new Date(2026, 10, 1, 9, 5);
    expect(initialTimes(created.toISOString(), 3900)).toEqual({ start: hhmm(created), end: "10:10" });
    expect(initialTimes(created.toISOString(), null).end).toBe("09:05"); // no made-up duration
  });
  it("moves the date only when the day changes", () => {
    const iso = new Date(2026, 10, 1, 9, 30).toISOString();
    expect(movedWorkoutDate(iso, new Date(2026, 10, 1))).toBe(iso);
    expect(movedWorkoutDate(iso, new Date(2026, 9, 20))).toBe(new Date(2026, 9, 20, 9, 30).toISOString());
  });
});

describe("abandoned workout", () => {
  it("duration is last activity minus start", () => {
    const w = {
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T10:05:00.000Z",
      items: [{ updatedAt: "2026-01-01T10:30:00.000Z", sets: [{ updatedAt: "2026-01-01T11:00:00.000Z" }] }],
    };
    expect(abandonedDurationSeconds(w)).toBe(3600);
  });
});
