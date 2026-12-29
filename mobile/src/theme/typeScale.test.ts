import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { themes } from "./themes.generated";
import { MAX_FONT_SCALE, typeScale } from "./typography";

const dir = join(__dirname, "../features/workouts");
// Workout path (#200): workout screen, set editor/rows, exercise card, timer/summary cards, summary modal.
const FILES = [
  "WorkoutScreen.tsx",
  "SetEditor.tsx",
  "WorkoutItemCard.tsx",
  "WorkoutItemHeader.tsx",
  "SetRow.tsx",
  "SetChoiceRow.tsx",
  "ExerciseNotes.tsx",
  "WorkoutOverview.tsx",
  "ActiveWorkoutBar.tsx",
  "WorkoutSummaryCard.tsx",
  "WorkoutSummaryModal.tsx",
];

const SCAN_ROOTS = [join(__dirname, ".."), join(__dirname, "../../app")];
function sourceFiles(d: string): string[] {
  return readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    if (statSync(p).isDirectory()) return sourceFiles(p);
    return /\.tsx?$/.test(n) && !/\.test\./.test(n) ? [p] : [];
  });
}
// Files on the active workout screen whose Text caps system font scaling (ScaledText or per-element prop).
const CAPPED = [
  "EmptyExercisesModal", "ExercisePhotoButton", "NumPad", "PlanBanner", "PlanChecklistModal", "SetEditor",
  "StepField", "SetChoiceRow", "UndoToast", "WorkoutActionBar", "WorkoutEditModal", "WorkoutExerciseList",
  "WorkoutNotesModal", "WorkoutSummaryCard", "WorkoutSummaryModal", "ActiveWorkoutBar", "WorkoutTopBar",
  "CountdownChip", "CustomTimerSheet",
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

  it("no style in src/ or app/ sets a font size below 12", () => {
    const offenders = SCAN_ROOTS.flatMap(sourceFiles).flatMap((f) =>
      [...readFileSync(f, "utf8").matchAll(/fontSize:\s*(\d+(?:\.\d+)?)/g)]
        .filter((m) => Number(m[1]) < 12)
        .map((m) => `${f}: ${m[0]}`),
    );
    expect(offenders).toEqual([]);
  });

  it.each(CAPPED)("%s renders Text through ScaledText", (name) => {
    const src = readFileSync(join(dir, `${name}.tsx`), "utf8");
    expect(src).toContain('import { ScaledText as Text } from "@/ui/ScaledText";');
    expect(src).not.toMatch(/import \{[^}]*\bText\b[^}]*\} from "react-native"/);
  });

  it("caps font scaling at 1.3 in the set editor and set rows", () => {
    for (const file of ["SetEditor.tsx", "SetRow.tsx"]) {
      expect(readFileSync(join(dir, file), "utf8")).toContain(
        "maxFontSizeMultiplier={MAX_FONT_SCALE}",
      );
    }
    expect(MAX_FONT_SCALE).toBe(1.3);
  });

  it.each(Object.keys(themes) as (keyof typeof themes)[])(
    "%s: text-sub and text-muted reach 4.5:1 on bg, surface and surface2",
    (name) => {
      const c = themes[name].colors;
      for (const fg of [c.textSub, c.textMuted])
        for (const bg of [c.bg, c.surface, c.surface2])
          expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
    },
  );
});
