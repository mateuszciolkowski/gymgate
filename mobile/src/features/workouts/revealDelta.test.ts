import { revealDelta } from "./revealDelta";

describe("revealDelta", () => {
  it("is 0 when the row ends above the visible bottom", () => {
    expect(revealDelta(500, 50, 700)).toBe(0);
    expect(revealDelta(638, 50, 700)).toBe(0); // exactly at the margin
  });
  it("is how far the row sticks out under the bar or number pad, plus the margin", () => {
    expect(revealDelta(680, 50, 700)).toBe(42);
  });
});
