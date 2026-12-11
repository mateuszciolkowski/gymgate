import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "../..");
const dir = join(root, "features/workouts/components/workout-detail");
// Workout path (#200): workout screen, set rows, exercise card, timer/summary cards, summary modal.
const FILES = readdirSync(dir)
  .filter((f) =>
    /^(Workout(Detail|Summary|Timer|Item).*|SetRowEditable|DraftSetRow|SuggestionChips)\.tsx$/.test(
      f,
    ),
  )
  .filter((f) => !f.includes(".test."));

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
  it("finds the workout-path files", () => {
    expect(FILES.length).toBeGreaterThanOrEqual(8);
  });

  it.each(FILES.filter((f) => !f.includes(".test.")))(
    "%s has no font size below 12px",
    (file) => {
      const src = readFileSync(join(dir, file), "utf8");
      const sizes = [
        ...src.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g),
        ...src.matchAll(/fontSize:\s*"?(\d+(?:\.\d+)?)/g),
      ].map((m) => Number(m[1]));
      expect(sizes.filter((s) => s < 12)).toEqual([]);
    },
  );

  it("defines the scale tokens", () => {
    const css = readFileSync(join(root, "index.css"), "utf8");
    expect(css).toMatch(/--text-label:\s*12px/);
    expect(css).toMatch(/--text-body:\s*14px/);
    expect(css).toMatch(/--text-value:\s*16px/);
  });

  it("sand text-sub reaches 4.5:1 on its surfaces", () => {
    const css = readFileSync(join(root, "index.css"), "utf8");
    const block = css.slice(css.indexOf("html.sand {"));
    const get = (name: string) =>
      new RegExp(`--gg-${name}:\\s*(#[0-9A-Fa-f]{6})`).exec(block)![1];
    for (const s of ["bg", "surface", "surface2"])
      expect(contrast(get("text-sub"), get(s))).toBeGreaterThanOrEqual(4.5);
  });
});
