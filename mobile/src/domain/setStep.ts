// Identical in the PWA (frontend/src/utils/setStep.ts); fixture shared/parity/setStep.json.

export const WEIGHT_STEP_STORAGE_KEY = "gymgate-weight-step";
export const WEIGHT_STEPS = [1, 2.5, 5] as const;
const DEFAULT_WEIGHT_STEP = 2.5;

/** A set field as typed (dot or comma; empty or invalid = 0) plus `delta`, rounded to 2 decimals, never below `min`. */
export function stepSetValue(raw: string, delta: number, min: number): number {
  const n = Number(raw.trim().replace(",", "."));
  const next = Math.round(((Number.isFinite(n) ? n : 0) + delta) * 100) / 100;
  return Math.max(min, next);
}

/** Weight step stored on the device: 1, 2.5 or 5 kg, otherwise 2.5 (#207). */
export function parseWeightStep(raw: string | null): number {
  const n = Number(raw);
  return raw !== null && (WEIGHT_STEPS as readonly number[]).includes(n) ? n : DEFAULT_WEIGHT_STEP;
}
