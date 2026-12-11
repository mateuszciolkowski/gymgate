import { readFileSync } from "node:fs";
import { join } from "node:path";
import { themes } from "./themes.generated";
import { MAX_FONT_SCALE, typeScale } from "./typography";

const dir = join(__dirname, "../features/workouts");
// Workout path (#200): workout screen, set editor/rows, exercise card, timer/summary cards, summary modal.
const FILES = [
  "WorkoutScreen.tsx",
  "SetEditor.tsx",
  "WorkoutItemCard.tsx",
  "WorkoutTimerCard.tsx",
  "WorkoutSummaryCard.tsx",
  "WorkoutSummaryModal.tsx",
  "SuggestionChips.tsx",
];

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("type scale (#200)", () => {
  it("label is at least 12", () => {
    expect(typeScale.label).toBeGreaterThanOrEqual(12);
    expect(typeScale.body).toBeGreaterThanOrEqual(14);
  });

  it.each(FILES)("%s has no font size below 12", (file) => {
    const src = readFileSync(join(dir, file), "utf8");
    const sizes = [...src.matchAll(/fontSize:\s*(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
    expect(sizes.filter((s) => s < 12)).toEqual([]);
  });

  it("caps font scaling at 1.3 in the set editor and set rows", () => {
    for (const file of ["SetEditor.tsx", "WorkoutItemCard.tsx"]) {
      expect(readFileSync(join(dir, file), "utf8")).toContain(
        "maxFontSizeMultiplier={MAX_FONT_SCALE}",
      );
    }
    expect(MAX_FONT_SCALE).toBe(1.3);
  });

  it("sand text-sub reaches 4.5:1 on its surfaces", () => {
    const c = themes.sand.colors;
    expect(contrast(c.textSub, c.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.textSub, c.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.textSub, c.surface2)).toBeGreaterThanOrEqual(4.5);
  });
});
