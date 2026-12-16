import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "../..");
const dir = join(root, "features/workouts/components/workout-detail");
// Workout path (#200): workout screen, set rows, exercise card, timer/summary cards, summary modal.
const FILES = readdirSync(dir)
  .filter((f) =>
    /^(Workout(Detail|Summary|Timer|Item).*|SetRowEditable|SetEditor|SuggestionChips|Exercise(Notes|Insights|SwapModal))\.tsx$/.test(
      f,
    ),
  )
  .filter((f) => !f.includes(".test."));

function sourceFiles(d: string): string[] {
  return readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    if (statSync(p).isDirectory()) return sourceFiles(p);
    return /\.tsx?$/.test(n) && !/\.test\./.test(n) ? [p] : [];
  });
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

  it("no text in src/ is set below 12px", () => {
    const offenders = sourceFiles(root).flatMap((f) =>
      [
        ...readFileSync(f, "utf8").matchAll(/text-\[(\d+(?:\.\d+)?)px\]|fontSize:\s*"?(\d+(?:\.\d+)?)/g),
      ]
        .filter((m) => Number(m[1] ?? m[2]) < 12)
        .map((m) => `${f}: ${m[0]}`),
    );
    expect(offenders).toEqual([]);
  });

  it("defines the scale tokens", () => {
    const css = readFileSync(join(root, "index.css"), "utf8");
    expect(css).toMatch(/--text-label:\s*12px/);
    expect(css).toMatch(/--text-body:\s*14px/);
    expect(css).toMatch(/--text-value:\s*16px/);
  });
});
