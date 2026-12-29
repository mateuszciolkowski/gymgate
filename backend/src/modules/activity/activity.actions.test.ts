import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { operationSchema } from "../sync/sync.schema.js";
import { KINDS, operationActivity, requestActivities } from "./activity.actions.js";

const source = readFileSync(new URL("./activity.actions.ts", import.meta.url), "utf8");
const labels = readFileSync(new URL("../../../../frontend/src/features/admin/activityText.ts", import.meta.url), "utf8");
const operations = [...JSON.stringify(readFileSync(new URL("../sync/sync.schema.ts", import.meta.url), "utf8")).matchAll(/op\(\\"([\w.]+)\\"/g)].map((m) => m[1]!);
const actions = [...new Set([...operations, ...[...source.matchAll(/(?:one\(|action: |\? |: )"([a-zA-Z]+\.[a-zA-Z]+)"/g)].map((m) => m[1]!), "app.open", "account.login", "account.register", "account.resetPassword", "account.confirmEmail"])];

describe("activity actions", () => {
  it("every action has a kind to filter by and words in the panel", () => {
    expect(operationSchema).toBeTruthy();
    expect(operations.length).toBeGreaterThan(30);
    for (const action of actions) {
      expect(Object.values(KINDS).flat().some((start) => action.startsWith(start)), action).toBe(true);
      expect(labels.includes(`"${action}":`), action).toBe(true);
    }
  });

  it("reading and unknown requests are not an activity; a query string does not matter", () => {
    expect(requestActivities("GET", "/api/workouts", {})).toEqual([]);
    expect(requestActivities("POST", "/api/coach/notices/seen", {})).toEqual([]);
    expect(requestActivities("DELETE", "/api/workouts/active?x=1", {})).toEqual([{ action: "workout.leave" }]);
    expect(requestActivities("PATCH", "/api/workouts/w1", { status: "COMPLETED" })).toEqual([{ action: "workout.complete", about: { table: "workout", id: "w1" } }]);
  });

  it("a phone whose clock is ahead does not write into the future", () => {
    const now = new Date("2026-12-29T10:00:00Z");
    expect(operationActivity({ type: "set.delete", id: "s", at: "2027-01-01T00:00:00Z" }, now).at).toBe(now);
  });
});
