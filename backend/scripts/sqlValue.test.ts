import { describe, expect, it } from "vitest";
import { escapeSqlValue } from "./sqlValue.js";

describe("escapeSqlValue", () => {
  it("writes a Json array of objects (users.weeklyGoals) as JSON text", () => {
    expect(escapeSqlValue([{ week: "2026-12-14", goal: 3 }])).toBe(`'[{"week":"2026-12-14","goal":3}]'`);
  });

  it("writes a Json object as JSON text with quotes escaped", () => {
    expect(escapeSqlValue({ name: "O'Neil" })).toBe(`'{"name":"O''Neil"}'`);
  });

  it("keeps text arrays as Postgres array literals", () => {
    expect(escapeSqlValue(["CHEST", 'a"b'])).toBe(`'{"CHEST","a\\"b"}'`);
    expect(escapeSqlValue([])).toBe("'{}'");
  });

  it("prints a Decimal-like object as a number", () => {
    expect(escapeSqlValue({ toString: () => "12.5" })).toBe("12.5");
  });

  it("handles scalars", () => {
    expect(escapeSqlValue(null)).toBe("NULL");
    expect(escapeSqlValue(true)).toBe("TRUE");
    expect(escapeSqlValue(7)).toBe("7");
    expect(escapeSqlValue("it's")).toBe("'it''s'");
  });
});
