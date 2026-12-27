import { describe, expect, it } from "vitest";
import builtin from "../prisma/data/builtinExercises.json" with { type: "json" };
import { operationSchema } from "../src/modules/sync/sync.schema.js";
import { demoOps } from "./seed-demo-account.js";

const exerciseIds = new Map((builtin as { id: string; name: string }[]).map((e) => [e.name, e.id]));
const input = { userId: "5ba2223f-387d-431f-b988-bdd05bab93b4", exerciseIds, now: new Date("2026-12-27T10:00:00Z"), weeks: 78 };
const ops = demoOps(input);

describe("demoOps", () => {
  it("makes a lot of training out of operations the server accepts", () => {
    expect(ops.filter((o) => o.type === "workout.complete").length).toBeGreaterThan(200);
    for (const op of ops) expect(operationSchema.safeParse(op).error?.issues).toBeUndefined();
  });

  it("gives the same operations again, with no id used twice", () => {
    expect(demoOps(input)).toEqual(ops);
    expect(new Set(ops.map((o) => o.opId)).size).toBe(ops.length);
  });

  it("publishes nothing, deletes nothing and leaves the future alone", () => {
    expect(ops.filter((o) => o.isPublic || o.isGlobal || o.type.endsWith(".delete"))).toEqual([]);
    expect(ops.every((o) => Date.parse(o.at) <= input.now.getTime())).toBe(true);
  });

  it("gives another account other ids", () => {
    const other = new Set(demoOps({ ...input, userId: "00000000-0000-4000-8000-000000000001" }).map((o) => o.opId));
    expect(ops.some((o) => other.has(o.opId))).toBe(false);
  });
});
