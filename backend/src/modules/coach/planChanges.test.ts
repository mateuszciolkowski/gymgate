import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { planChanges, type ChangeDay, type PlanChanges } from "./planChanges.js";

const fixture = JSON.parse(readFileSync(join(__dirname, "../../../../shared/parity/coachChanges.json"), "utf8")) as {
  changes: { name: string; before: ChangeDay[]; after: ChangeDay[]; expected: PlanChanges }[];
};

describe("planChanges (shared/parity/coachChanges.json)", () => {
  it.each(fixture.changes)("$name", ({ before, after, expected }) => {
    expect(planChanges(before, after)).toEqual(expected);
  });
});
