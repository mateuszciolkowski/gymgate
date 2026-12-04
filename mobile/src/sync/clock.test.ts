import { openNodeDb } from "../db/testing";
import { getClockOffset, makeClock, recordServerTime } from "./clock";

const T = Date.parse("2026-01-01T10:00:00.000Z");

describe("clock", () => {
  it("takes the offset from the middle of the request, not from the moment the response arrived", () => {
    const db = openNodeDb();
    // Device and server agree; the request took 3 s and the server stamped it half way.
    recordServerTime(db, new Date(T + 1_500).toISOString(), T, T + 3_000);
    expect(getClockOffset(db)).toBe(0);
  });

  it("never goes backwards when a slow response moves the offset (a later edit must not lose as superseded)", () => {
    const db = openNodeDb();
    let device = T;
    const clock = makeClock(db, () => device);
    recordServerTime(db, new Date(T - 100).toISOString(), T, T); // offset -0.1 s
    const first = clock(); // set saved at t
    recordServerTime(db, new Date(T - 3_000).toISOString(), T, T); // worst case: offset drops to -3 s
    device = T + 2_500;
    const second = clock(); // corrected 2.5 s later: raw time would be t - 0.5 s, before `first`
    expect(first).toBe(new Date(T - 100).toISOString());
    expect(Date.parse(second)).toBeGreaterThan(Date.parse(first));
    device = T + 10_000;
    expect(clock()).toBe(new Date(T + 7_000).toISOString()); // real time is ahead again: no drift is kept
  });

  it("is monotonic across clock instances and restarts (the last timestamp is stored)", () => {
    const db = openNodeDb();
    const a = makeClock(db, () => T)();
    const b = makeClock(db, () => T - 500)();
    const c = makeClock(db, () => T - 500)();
    expect([a, b, c]).toEqual([...[a, b, c]].sort());
    expect(new Set([a, b, c]).size).toBe(3);
  });

  it("does not stay stuck on a timestamp far in the future (wrong device clock before a sync)", () => {
    const db = openNodeDb();
    makeClock(db, () => T + 86_400_000)();
    expect(makeClock(db, () => T)()).toBe(new Date(T).toISOString());
  });
});
