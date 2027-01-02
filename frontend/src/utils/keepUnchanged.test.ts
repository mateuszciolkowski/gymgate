import { describe, expect, it } from "vitest";
import { keepUnchanged } from "./keepUnchanged";

const row = (id: string, weight: number) => ({ id, items: [{ sets: [{ weight, note: null }] }] });

describe("keepUnchanged", () => {
  const before = [row("a", 1), row("b", 2)];

  it("gives back the same list when nothing changed", () => {
    expect(keepUnchanged(before, structuredClone(before))).toBe(before);
  });

  it("replaces only the changed row", () => {
    const list = keepUnchanged(before, [row("a", 1), row("b", 3)]);
    expect(list).toEqual([row("a", 1), row("b", 3)]);
    expect(list[0]).toBe(before[0]);
  });

  it("sees an added, a removed and a moved row, and a field that came or went", () => {
    expect(keepUnchanged(before, [row("c", 1), ...before])).toHaveLength(3);
    expect(keepUnchanged(before, [row("b", 2)])).toEqual([row("b", 2)]);
    expect(keepUnchanged(before, [row("b", 2), row("a", 1)]).map((r) => r.id)).toEqual(["b", "a"]);
    const more = [{ ...row("a", 1), name: undefined }, row("b", 2)];
    expect(keepUnchanged(before, more)).toEqual(more);
    expect(keepUnchanged(before, more)).not.toBe(before);
  });
});
