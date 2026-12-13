import { BODY_GENDER_STORAGE_KEY, parseBodyGender, type BodyGender } from "./muscleLoad";
import { parseProgressionSettings, PROGRESSION_STORAGE_KEY, type ProgressionSettings } from "./progression";
import { changeGoal, GOAL_HISTORY_STORAGE_KEY, parseGoalHistory, parseWeeklyGoal, WEEKLY_GOAL_STORAGE_KEY, type GoalPeriod } from "./weeklyStreak";
import { parseWeightStep, WEIGHT_STEP_STORAGE_KEY } from "./setStep";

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

/** Which goal applied from which week (ADR 021). */
export const loadGoalHistory = (): GoalPeriod[] => parseGoalHistory(localStorage.getItem(GOAL_HISTORY_STORAGE_KEY), loadWeeklyGoal());

/** The new goal counts from the current week; earlier weeks keep the goal they had. */
export function saveWeeklyGoal(goal: number): void {
  localStorage.setItem(GOAL_HISTORY_STORAGE_KEY, JSON.stringify(changeGoal(loadGoalHistory(), goal, new Date())));
  localStorage.setItem(WEEKLY_GOAL_STORAGE_KEY, String(goal));
}

/** Weight step of the −/+ buttons in the set editor (#207), on the device. */
export const loadWeightStep = (): number => parseWeightStep(localStorage.getItem(WEIGHT_STEP_STORAGE_KEY));

export function saveWeightStep(step: number): void {
  localStorage.setItem(WEIGHT_STEP_STORAGE_KEY, String(step));
}

/** Body drawing of the muscle map (#147), on the device. */
export const loadBodyGender = (): BodyGender => parseBodyGender(localStorage.getItem(BODY_GENDER_STORAGE_KEY));

export function saveBodyGender(gender: BodyGender): void {
  localStorage.setItem(BODY_GENDER_STORAGE_KEY, gender);
}
