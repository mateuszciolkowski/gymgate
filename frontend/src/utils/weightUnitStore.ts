import { useSyncExternalStore } from "react";
import { parsePoundKeys, parseStatsUnit, STATS_UNIT_STORAGE_KEY, WEIGHT_UNITS_STORAGE_KEY, type WeightUnit } from "./weightUnit";

/** Which machines are measured in pounds (ADR 085), on the device like the weight step; everything else is in kg. */
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const loadWeightUnit = (key: string): WeightUnit => (parsePoundKeys(localStorage.getItem(WEIGHT_UNITS_STORAGE_KEY)).includes(key) ? "lb" : "kg");

export function saveWeightUnit(key: string, unit: WeightUnit): void {
  const others = parsePoundKeys(localStorage.getItem(WEIGHT_UNITS_STORAGE_KEY)).filter((k) => k !== key);
  localStorage.setItem(WEIGHT_UNITS_STORAGE_KEY, JSON.stringify(unit === "lb" ? [...others, key] : others));
  listeners.forEach((l) => l());
}

/** The unit of one machine (`unitKey`); follows a change made on another card. */
export const useWeightUnit = (key: string): WeightUnit => useSyncExternalStore(subscribe, () => loadWeightUnit(key));
/** The stored list of machines in lb, for the settings. */
export const useWeightUnits = (): string | null => useSyncExternalStore(subscribe, () => localStorage.getItem(WEIGHT_UNITS_STORAGE_KEY));

const loadStatsUnit = (): WeightUnit => parseStatsUnit(localStorage.getItem(STATS_UNIT_STORAGE_KEY));
export function saveStatsUnit(unit: WeightUnit): void {
  localStorage.setItem(STATS_UNIT_STORAGE_KEY, unit);
  listeners.forEach((l) => l());
}
/** The unit of statistics and charts (ADR 086). */
export const useStatsUnit = (): WeightUnit => useSyncExternalStore(subscribe, loadStatsUnit);
