/**
 * Progression suggestion (ADR 011, #125): double progression on a rep range.
 * The PWA has the same module in `frontend/src/utils/progression.ts`; both are checked by
 * `shared/parity/progression.json`.
 */
export type CountedSets = "heaviest" | "all";

/** The rep range and the counted sets: what the settings modal edits. */
export interface ProgressionRange {
  repMin: number;
  repMax: number;
  /** Which sets of the previous session decide a weight increase: only the heaviest ones (warm-ups ignored) or all. */
  countedSets: CountedSets;
}

export interface ProgressionSettings extends ProgressionRange {
  /** The "Sugerowane" chip is shown only when the user switched suggestions on in the menu; off by default (#138). */
  enabled: boolean;
}

export interface SuggestedSet {
  weight: string;
  reps: number;
}

interface PreviousSet {
  setNumber: number;
  weight: string;
  repetitions: number;
}

export const DEFAULT_PROGRESSION: ProgressionSettings = { enabled: false, repMin: 8, repMax: 12, countedSets: "heaviest" };
// TODO(#126): the step will depend on the equipment and the gym; one step for everything until then.
export const WEIGHT_STEP_KG = 2.5;
export const MAX_REPS_SETTING = 50;
/** Device-level key (localStorage in the PWA, expo-sqlite/kv-store in the app), like the theme. */
export const PROGRESSION_STORAGE_KEY = "progression";

const formatWeight = (kg: number) => String(Number(kg.toFixed(2)));

export function isValidProgressionSettings(s: ProgressionRange): boolean {
  return (
    Number.isInteger(s.repMin) &&
    Number.isInteger(s.repMax) &&
    s.repMin >= 1 &&
    s.repMax >= s.repMin &&
    s.repMax <= MAX_REPS_SETTING &&
    (s.countedSets === "heaviest" || s.countedSets === "all")
  );
}

/** Stored JSON → settings; anything missing or invalid falls back to the defaults. */
export function parseProgressionSettings(raw: string | null): ProgressionSettings {
  if (!raw) return DEFAULT_PROGRESSION;
  try {
    const parsed = { ...DEFAULT_PROGRESSION, ...(JSON.parse(raw) as Partial<ProgressionSettings>) };
    const enabled = parsed.enabled === true;
    if (!isValidProgressionSettings(parsed)) return { ...DEFAULT_PROGRESSION, enabled };
    return { ...parsed, enabled };
  } catch {
    return DEFAULT_PROGRESSION;
  }
}

/**
 * Suggested values for set `setNumber`, from the sets of the previous session of the exercise.
 * - every counted set reached `repMax`: one weight step more, `repMin` reps;
 * - otherwise the same weight (never lower, also after a worse session), one rep more, capped at `repMax`;
 * - bodyweight (0 kg): only one rep more.
 * Null without a previous session.
 */
export function suggestNextSet(
  previous: PreviousSet[],
  setNumber: number,
  settings: ProgressionRange,
  step = WEIGHT_STEP_KG,
): SuggestedSet | null {
  if (previous.length === 0) return null;
  const top = Math.max(...previous.map((s) => Number(s.weight)));
  const counted = settings.countedSets === "heaviest" ? previous.filter((s) => Number(s.weight) === top) : previous;
  const base = counted.find((s) => s.setNumber === setNumber) ?? counted[counted.length - 1]!;
  if (top <= 0) return { weight: "0", reps: base.repetitions + 1 };
  if (counted.every((s) => s.repetitions >= settings.repMax)) {
    return { weight: formatWeight(top + step), reps: settings.repMin };
  }
  return { weight: formatWeight(Number(base.weight)), reps: Math.min(base.repetitions + 1, settings.repMax) };
}
