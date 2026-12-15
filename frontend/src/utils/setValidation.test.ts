import { describe, expect, it } from "vitest";
import { parseSetInput, SET_MESSAGE } from "./setValidation";

describe("parseSetInput", () => {
  it("accepts a valid set and reads an empty weight as 0", () => {
    expect(parseSetInput("62.5", "8")).toEqual({ ok: true, weight: 62.5, reps: 8 });
    expect(parseSetInput("", "1")).toEqual({ ok: true, weight: 0, reps: 1 });
  });

  it("rejects fractional reps and values beyond the server limits (#193)", () => {
    expect(parseSetInput("60", "2.5")).toEqual({ ok: false, message: SET_MESSAGE });
    expect(parseSetInput("60", "10001").ok).toBe(false);
    expect(parseSetInput("10000", "5").ok).toBe(false);
    expect(parseSetInput("60", "").ok).toBe(false);
  });

  it("keeps the PWA's finer weight steps and the server maximum 9999.99", () => {
    expect(parseSetInput("62.25", "5").ok).toBe(true);
    expect(parseSetInput("9999.99", "5").ok).toBe(true);
  });
});
