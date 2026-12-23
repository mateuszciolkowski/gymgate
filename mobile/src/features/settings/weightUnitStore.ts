import { useSyncExternalStore } from "react";
import { parsePoundKeys, parseStatsUnit, STATS_UNIT_STORAGE_KEY, WEIGHT_UNITS_STORAGE_KEY, type WeightUnit } from "@/domain/weightUnit";
import { loadDeviceValue, saveDeviceValue } from "./progressionStore";

/** Which machines are measured in pounds (ADR 085), on the device like the weight step; everything else is in kg. */
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const loadWeightUnit = (key: string): WeightUnit => (parsePoundKeys(loadDeviceValue(WEIGHT_UNITS_STORAGE_KEY)).includes(key) ? "lb" : "kg");

export function saveWeightUnit(key: string, unit: WeightUnit): void {
  const others = parsePoundKeys(loadDeviceValue(WEIGHT_UNITS_STORAGE_KEY)).filter((k) => k !== key);
  saveDeviceValue(WEIGHT_UNITS_STORAGE_KEY, JSON.stringify(unit === "lb" ? [...others, key] : others));
  listeners.forEach((l) => l());
}

/** The unit of one machine (`unitKey`); follows a change made on another card. */
export const useWeightUnit = (key: string): WeightUnit => useSyncExternalStore(subscribe, () => loadWeightUnit(key));
/** Any change of the units, for text built outside a card (Live Activity). */
export const useWeightUnits = (): string | null => useSyncExternalStore(subscribe, () => loadDeviceValue(WEIGHT_UNITS_STORAGE_KEY));

const loadStatsUnit = (): WeightUnit => parseStatsUnit(loadDeviceValue(STATS_UNIT_STORAGE_KEY));
export function saveStatsUnit(unit: WeightUnit): void {
  saveDeviceValue(STATS_UNIT_STORAGE_KEY, unit);
  listeners.forEach((l) => l());
}
/** The unit of statistics and charts (ADR 086). */
export const useStatsUnit = (): WeightUnit => useSyncExternalStore(subscribe, loadStatsUnit);
