import { parseProgressionSettings, PROGRESSION_STORAGE_KEY, type ProgressionSettings } from "./progression";

/** Progression settings live on the device, like the theme (ADR 011). */
export function loadProgressionSettings(): ProgressionSettings {
  return parseProgressionSettings(localStorage.getItem(PROGRESSION_STORAGE_KEY));
}

export function saveProgressionSettings(settings: ProgressionSettings): void {
  localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(settings));
}

export const countedSetsLabel = (counted: ProgressionSettings["countedSets"]) =>
  counted === "heaviest" ? "serie z największym ciężarem" : "wszystkie serie";

export const progressionSummary = (s: ProgressionSettings) => `Zakres ${s.repMin}–${s.repMax} powt. · ${countedSetsLabel(s.countedSets)}`;
