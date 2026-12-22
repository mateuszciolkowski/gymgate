// Identical in the PWA (frontend/src/utils/setStep.ts); fixture shared/parity/setStep.json.

export const WEIGHT_STEP_STORAGE_KEY = "gymgate-weight-step";
export const WEIGHT_STEPS = [1, 2.5, 5] as const;
const DEFAULT_WEIGHT_STEP = 2.5;

/** A set field as typed (dot or comma; empty = `base`, the value hinted in grey; invalid = 0) plus `delta`, rounded to 2 decimals, never below `min`. */
export function stepSetValue(raw: string, delta: number, min: number, base = ""): number {
  const n = Number((raw.trim() || base).replace(",", "."));
  const next = Math.round(((Number.isFinite(n) ? n : 0) + delta) * 100) / 100;
  return Math.max(min, next);
}

/** Weight step stored on the device: 1, 2.5 or 5 kg, otherwise 2.5 (#207). */
export function parseWeightStep(raw: string | null): number {
  const n = Number(raw);
  return raw !== null && (WEIGHT_STEPS as readonly number[]).includes(n) ? n : DEFAULT_WEIGHT_STEP;
}

/** Whether a set field may show `text` while typing: digits, and one comma when `decimal`. Saving checks the rest. */
export const isTypedSetValue = (text: string, decimal: boolean): boolean => (decimal ? /^\d*,?\d*$/ : /^\d*$/).test(text);

/**
 * A key of the number pad (#262): `key` replaces the selection; an empty key deletes the selection or the character
 * before the caret. Returns the new text and caret, or null when the field does not take it.
 */
export function pressPadKey(text: string, key: string, start: number, end: number, decimal: boolean): { text: string; caret: number } | null {
  const from = key === "" && start === end ? Math.max(0, start - 1) : start;
  const next = text.slice(0, from) + key + text.slice(end);
  return isTypedSetValue(next, decimal) ? { text: next, caret: from + key.length } : null;
}
