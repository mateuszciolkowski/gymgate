import { describe, expect, it } from "vitest";
import { planVersionLabel } from "./planVersion";

describe("planVersionLabel", () => {
  it("is shown only from the second version", () => {
    expect([undefined, 0, 1].map(planVersionLabel)).toEqual([null, null, null]);
    expect([2, 10].map(planVersionLabel)).toEqual(["Wersja 2", "Wersja 10"]);
  });
});
