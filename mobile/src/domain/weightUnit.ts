import { formatNumber } from "./numberFormat";
import type { SetChoices } from "./readySet";
import { stepSetValue } from "./setStep";

/**
 * Pounds on the machines the user picks (ADR 085). Weights are always stored in kg; the unit is only how a set is
 * typed and shown while training. Identical in the other client (`frontend/src/utils/weightUnit.ts`); fixture shared/parity/weightUnit.json.
 */
export type WeightUnit = "kg" | "lb";
/** Device-level key, like the weight step. */
export const WEIGHT_UNITS_STORAGE_KEY = "gymgate-weight-units";

/** The one unit of statistics and charts (ADR 086), on the device. */
export const STATS_UNIT_STORAGE_KEY = "gymgate-stats-unit";
export const parseStatsUnit = (raw: string | null): WeightUnit => (raw === "lb" ? "lb" : "kg");

const KG_PER_LB = 0.45359237;
/** Stored kg have 2 decimals, so a weight typed in lb comes back at most this far off. */
const LB_NOISE = 0.012;
const LB_STEPS: Record<string, number> = { "1": 2.5, "2.5": 5, "5": 10 };

const round = (n: number, digits: number) => Number(n.toFixed(digits));
const nearest = (n: number, step: number) => Math.round(n / step) * step;
/** The quarter pound this weight was typed as, else null. */
const typedLb = (kg: number): number | null => {
  const lb = kg / KG_PER_LB;
  const quarter = nearest(lb, 0.25);
  return Math.abs(lb - quarter) <= LB_NOISE ? quarter : null;
};

/** A value typed in `unit` as stored kg. */
export const toKg = (value: number, unit: WeightUnit): number => (unit === "lb" ? round(value * KG_PER_LB, 2) : value);

/** Stored kg in `unit`: a weight typed in lb comes back exactly, any other to 0.1 lb. */
export const fromKg = (kg: number, unit: WeightUnit): number => (unit === "lb" ? (typedLb(kg) ?? round(kg / KG_PER_LB, 1)) : kg);

/** "135 lb", "62,5 kg". */
export const weightText = (kg: string | number, unit: WeightUnit): string => `${formatNumber(fromKg(Number(kg), unit))} ${unit}`;

/** Chart points (kg) in `unit`. */
export const pointsInUnit = <P extends { value: number }>(points: P[], unit: WeightUnit): P[] =>
  unit === "kg" ? points : points.map((p) => ({ ...p, value: fromKg(p.value, unit) }));

/** The −/+ step in `unit`: 1, 2.5 or 5 kg in the settings are 2.5, 5 or 10 lb. */
export const unitStep = (stepKg: number, unit: WeightUnit): number => (unit === "lb" ? (LB_STEPS[String(stepKg)] ?? 5) : stepKg);

/** One tap of −/+: `stepSetValue`, but a converted weight no lb stack has (132,3) goes to the next full step first. */
export function stepWeight(raw: string, delta: number, base: string, unit: WeightUnit): number {
  const now = stepSetValue(raw, 0, 0, base);
  if (unit === "kg" || now % 0.5 === 0) return stepSetValue(raw, delta, 0, base);
  const step = Math.abs(delta);
  return (delta > 0 ? Math.ceil(now / step) : Math.floor(now / step)) * step;
}

/** The step for the progression assistant, which counts in kg. */
export const adviceStep = (stepKg: number, unit: WeightUnit): number => (unit === "lb" ? unitStep(stepKg, unit) * KG_PER_LB : stepKg);

/**
 * A proposed weight (in kg) that can be set in `unit`: one typed in the other unit is rounded to the step
 * (60 kg = 132,3 lb gives 130 lb; 135 lb = 61,23 kg gives 60 kg). Every other weight stays as it is.
 */
export function settableWeight(kg: string, unit: WeightUnit, stepKg: number): string {
  const n = Number(kg);
  if (!(n > 0)) return kg;
  const lb = typedLb(n);
  if (unit === "lb") {
    // 52,5 kg happens to be 115,75 lb: a round kg weight counts as typed in lb only at a whole 2,5 lb.
    if (lb !== null && (lb % 2.5 === 0 || (lb % 0.5 === 0 && n % 0.5 !== 0))) return kg;
    const step = unitStep(stepKg, unit);
    return String(toKg(Math.max(step, nearest(n / KG_PER_LB, step)), unit));
  }
  const fromPounds = lb !== null && lb % 2.5 === 0 && round(n % 0.25, 2) % 0.25 !== 0;
  return fromPounds ? String(round(Math.max(stepKg, nearest(n, stepKg)), 2)) : kg;
}

/** The ready-made choices of a set with weights that can be set in `unit`; "Spróbuj" goes when it became the same. */
export function choicesInUnit({ last, suggested }: SetChoices, unit: WeightUnit, stepKg: number): SetChoices {
  const l = last && { ...last, weight: settableWeight(last.weight, unit, stepKg) };
  const s = suggested && { ...suggested, weight: settableWeight(suggested.weight, unit, stepKg) };
  return { last: l, suggested: l && s && Number(l.weight) === Number(s.weight) && l.reps === s.reps ? null : s };
}

/** What the unit is remembered for: a named machine for every exercise on it, else the exercise in that gym. */
export const unitKey = (exerciseId: string, gymMachineId: string | null | undefined, gymId: string | null | undefined): string =>
  gymMachineId ? `m:${gymMachineId}` : `${exerciseId}@${gymId ?? "none"}`;

/** The stored choices of the device; anything broken counts as none. */
export function parsePoundKeys(raw: string | null): string[] {
  try {
    const keys: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(keys) ? keys.filter((k): k is string => typeof k === "string") : [];
  } catch {
    return [];
  }
}

/** The unit a stored weight was typed in, when its digits tell: 61,23 kg is 135 lb, 62,5 kg is kg; null when both fit. */
function typedUnit(kg: number): WeightUnit | null {
  if (!(kg > 0)) return null;
  const lb = typedLb(kg);
  if (round(kg % 0.25, 2) % 0.25 !== 0) return lb !== null && lb % 0.5 === 0 ? "lb" : null;
  return lb !== null && lb % 2.5 === 0 ? null : "kg";
}

/**
 * The unit of each place (`unitKey`) as the history shows it (ADR 137): the last set that tells it, from the newest
 * finished workout. It follows the account, so a new phone or the other client knows it without a choice.
 */
export function unitsFromHistory(
  workouts: ReadonlyArray<{
    status: string;
    workoutDate: string;
    gymId?: string | null;
    items: ReadonlyArray<{ exerciseId: string; gymMachineId?: string | null; sets: ReadonlyArray<{ weight: string | number }> }>;
  }>,
  home: string | null,
): Map<string, WeightUnit> {
  const units = new Map<string, WeightUnit>();
  const done = workouts.filter((w) => w.status === "COMPLETED").sort((a, b) => Date.parse(b.workoutDate) - Date.parse(a.workoutDate));
  for (const w of done) {
    for (const i of w.items) {
      const key = unitKey(i.exerciseId, i.gymMachineId, w.gymId ?? home);
      if (units.has(key)) continue;
      const unit = i.sets.reduce<WeightUnit | null>((last, s) => typedUnit(Number(s.weight)) ?? last, null);
      if (unit) units.set(key, unit);
    }
  }
  return units;
}

const KG_MARK = "kg:";
/** The unit picked on this device for a place, or null: "row@home" in the list is lb, "kg:row@home" is kg. */
export function pickedUnit(raw: string | null, key: string): WeightUnit | null {
  const keys = parsePoundKeys(raw);
  return keys.includes(KG_MARK + key) ? "kg" : keys.includes(key) ? "lb" : null;
}
/** The list with this choice instead of an earlier one. */
export const withPickedUnit = (raw: string | null, key: string, unit: WeightUnit): string =>
  JSON.stringify([...parsePoundKeys(raw).filter((k) => k !== key && k !== KG_MARK + key), unit === "kg" ? KG_MARK + key : key]);

/** A far bigger weight than last time on this machine, by about 2.2: the user read pounds and typed them as kg. */
export const looksLikePounds = (value: number, before: number | null): boolean => before !== null && before > 0 && value / before >= 1.8 && value / before <= 2.7;
