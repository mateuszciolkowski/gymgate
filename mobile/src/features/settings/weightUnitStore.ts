import { useSyncExternalStore } from "react";
import { parseStatsUnit, pickedUnit, STATS_UNIT_STORAGE_KEY, WEIGHT_UNITS_STORAGE_KEY, withPickedUnit, type WeightUnit } from "@/domain/weightUnit";
import { loadDeviceValue, saveDeviceValue, saveTraining } from "./progressionStore";

/** The unit of each machine (ADR 085, 137): the choice made on this device, else what the history shows, else kg. */
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

let historyVersion = 0;
let fromHistory: ReadonlyMap<string, WeightUnit> = new Map();
/** `unitsFromHistory` of the signed-in user, set by the app shell. */
export function setUnitsFromHistory(units: ReadonlyMap<string, WeightUnit>): void {
  fromHistory = units;
  historyVersion += 1;
  listeners.forEach((l) => l());
}

export const loadWeightUnit = (key: string): WeightUnit => pickedUnit(loadDeviceValue(WEIGHT_UNITS_STORAGE_KEY), key) ?? fromHistory.get(key) ?? "kg";

export function saveWeightUnit(key: string, unit: WeightUnit): void {
  saveDeviceValue(WEIGHT_UNITS_STORAGE_KEY, withPickedUnit(loadDeviceValue(WEIGHT_UNITS_STORAGE_KEY), key, unit));
  listeners.forEach((l) => l());
}

/** The unit of one machine (`unitKey`); follows a change made on another card. */
export const useWeightUnit = (key: string): WeightUnit => useSyncExternalStore(subscribe, () => loadWeightUnit(key));
/** Any change of the units, for text built outside a card (Live Activity). */
export const useWeightUnits = (): string => useSyncExternalStore(subscribe, () => `${historyVersion}|${loadDeviceValue(WEIGHT_UNITS_STORAGE_KEY) ?? ""}`);

const loadStatsUnit = (): WeightUnit => parseStatsUnit(loadDeviceValue(STATS_UNIT_STORAGE_KEY));
export function saveStatsUnit(unit: WeightUnit): void {
  saveTraining("statsUnit", unit);
  listeners.forEach((l) => l());
}
/** After the account's settings were taken over (ADR 173). */
export const refreshUnits = (): void => listeners.forEach((l) => l());
/** The unit of statistics and charts (ADR 086). */
export const useStatsUnit = (): WeightUnit => useSyncExternalStore(subscribe, loadStatsUnit);
