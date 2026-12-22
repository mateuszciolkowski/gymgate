import { describe, expect, it } from "vitest";
import fixture from "../../../../shared/parity/coachChanges.json";
import { planChanges, type ChangeDay } from "./planChanges";

describe("planChanges (shared/parity/coachChanges.json)", () => {
  it.each(fixture.changes.map((c) => [c.name, c] as const))("%s", (_name, c) => {
    expect(planChanges(c.before as ChangeDay[], c.after as ChangeDay[])).toEqual(c.expected);
  });
});
