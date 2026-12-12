import { parseProgressionSettings, PROGRESSION_STORAGE_KEY, type ProgressionSettings } from "./progression";
import { parseWeeklyGoal, WEEKLY_GOAL_STORAGE_KEY } from "./weeklyStreak";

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

/** Weekly workout goal for the streak tile (#222), on the device like the progression settings. */
export const loadWeeklyGoal = (): number => parseWeeklyGoal(localStorage.getItem(WEEKLY_GOAL_STORAGE_KEY));

export function saveWeeklyGoal(goal: number): void {
  localStorage.setItem(WEEKLY_GOAL_STORAGE_KEY, String(goal));
}
