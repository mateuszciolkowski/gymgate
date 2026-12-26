import { photoSide } from "./ExercisePhotoButton";

describe("photoSide (#551)", () => {
  const none = { top: 0, bottom: 0 };
  // Everything around the photos, as in the window: 126 of chrome, a 24 label over each, 12 between them.
  const used = (side: number) => 126 + 2 * (side + 24) + 12;

  it("two photos with their labels fit the screen, from a small phone to a big one", () => {
    for (const [window, insets] of [
      [{ width: 375, height: 667 }, none],
      [{ width: 320, height: 568 }, none],
      [{ width: 402, height: 874 }, { top: 62, bottom: 34 }],
    ] as const) {
      const side = photoSide(window, insets, 2);
      expect(used(side)).toBeLessThanOrEqual(window.height - insets.top - insets.bottom);
      expect(side).toBeGreaterThan(180);
      expect(side).toBeLessThanOrEqual(window.width - 74);
    }
  });

  it("one photo takes the full width", () => {
    expect(photoSide({ width: 402, height: 874 }, none, 1)).toBe(328);
  });
});
