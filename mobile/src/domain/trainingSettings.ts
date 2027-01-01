import { parseWeightStep, WEIGHT_STEP_STORAGE_KEY, WEIGHT_STEPS } from "./setStep";
import { parseRestSeconds, REST_DURATIONS, REST_SECONDS_STORAGE_KEY, REST_TIMER_STORAGE_KEY } from "./restTimer";
import { RESERVE_STORAGE_KEY, WARM_UP_STORAGE_KEY } from "./timedSets";
import { PLATES_STORAGE_KEY } from "./plates";
import { WEIGHT_TRACKING_STORAGE_KEY } from "./bodyWeight";
import { STATS_UNIT_STORAGE_KEY, type WeightUnit } from "./weightUnit";

/**
 * Training settings on the account (ADR 173). The screens read the device's copy, one key each; the account holds only
 * what was set. The same file is in both clients; fixture `shared/parity/trainingSettings.json`.
 */
export interface TrainingSettings {
  reserve: boolean;
  warmUp: boolean;
  plates: boolean;
  restEnabled: boolean;
  restSeconds: number;
  weightTracking: boolean;
  weightStep: number;
  statsUnit: WeightUnit;
}
export type TrainingKey = keyof TrainingSettings;
export type TrainingChange = Partial<TrainingSettings>;

export const TRAINING_STORAGE_KEYS: Record<TrainingKey, string> = {
  reserve: RESERVE_STORAGE_KEY,
  warmUp: WARM_UP_STORAGE_KEY,
  plates: PLATES_STORAGE_KEY,
  restEnabled: REST_TIMER_STORAGE_KEY,
  restSeconds: REST_SECONDS_STORAGE_KEY,
  weightTracking: WEIGHT_TRACKING_STORAGE_KEY,
  weightStep: WEIGHT_STEP_STORAGE_KEY,
  statsUnit: STATS_UNIT_STORAGE_KEY,
};
export const TRAINING_KEYS = Object.keys(TRAINING_STORAGE_KEYS) as TrainingKey[];

/** A value as the device keeps it. */
export const trainingText = (value: TrainingSettings[TrainingKey]): string => (typeof value === "boolean" ? (value ? "1" : "0") : String(value));

/** What the device says, undefined when nobody set it there or it makes no sense. */
function trainingValue(key: TrainingKey, raw: string | null | undefined): TrainingSettings[TrainingKey] | undefined {
  if (!raw) return undefined;
  if (key === "restSeconds") return (REST_DURATIONS as readonly number[]).includes(Number(raw)) ? parseRestSeconds(raw) : undefined;
  if (key === "weightStep") return (WEIGHT_STEPS as readonly number[]).includes(Number(raw)) ? parseWeightStep(raw) : undefined;
  if (key === "statsUnit") return raw === "kg" || raw === "lb" ? raw : undefined;
  return raw === "1" ? true : raw === "0" ? false : undefined;
}

/**
 * Key by key: a change waiting here wins, then the account's value; a key the account does not have is sent from this
 * device. `use` = what the device takes over, `waiting` = what to send (null = nothing).
 */
export function adoptTraining(account: TrainingChange | null, waiting: TrainingChange | null, stored: Partial<Record<TrainingKey, string | null>>): { use: TrainingChange; waiting: TrainingChange | null } {
  const has = (change: TrainingChange | null, key: TrainingKey) => change?.[key] !== undefined;
  const use = Object.fromEntries(TRAINING_KEYS.filter((k) => !has(waiting, k) && has(account, k)).map((k) => [k, account![k]]));
  const missing = TRAINING_KEYS.filter((k) => !has(waiting, k) && !has(account, k)).flatMap((k) => {
    const value = trainingValue(k, stored[k]);
    return value === undefined ? [] : [[k, value] as const];
  });
  const next: TrainingChange = { ...Object.fromEntries(missing), ...waiting };
  return { use, waiting: Object.keys(next).length > 0 ? next : null };
}
