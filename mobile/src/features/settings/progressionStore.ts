import { BODY_GENDER_STORAGE_KEY, parseBodyGender, type BodyGender } from "@/domain/muscleLoad";
import { parseProgressionSettings, PROGRESSION_STORAGE_KEY, type ProgressionSettings } from "@/domain/progression";
import { changeGoal, GOAL_HISTORY_STORAGE_KEY, parseGoalHistory, parseWeeklyGoal, WEEKLY_GOAL_STORAGE_KEY, type GoalPeriod } from "@/domain/weeklyStreak";
import { parseWeightStep, WEIGHT_STEP_STORAGE_KEY } from "@/domain/setStep";

/** Device key/value store (expo-sqlite/kv-store in the app, a fake in tests). */
interface KvStore {
  getItemSync(key: string): string | null;
  setItemSync(key: string, value: string): void;
}

// Set once at startup (app/_layout.tsx), like the theme storage; without it the defaults apply.
let store: KvStore | null = null;

export function setProgressionStore(next: KvStore | null): void {
  store = next;
}

/** Progression settings live on the device, like the theme (ADR 011). */
export function loadProgressionSettings(): ProgressionSettings {
  return parseProgressionSettings(store?.getItemSync(PROGRESSION_STORAGE_KEY) ?? null);
}

export function saveProgressionSettings(settings: ProgressionSettings): void {
  store?.setItemSync(PROGRESSION_STORAGE_KEY, JSON.stringify(settings));
}

export const countedSetsLabel = (counted: ProgressionSettings["countedSets"]) =>
  counted === "heaviest" ? "serie z największym ciężarem" : "wszystkie serie";

export const progressionSummary = (s: ProgressionSettings) => `Zakres ${s.repMin}–${s.repMax} powt. · ${countedSetsLabel(s.countedSets)}`;

/** Weekly workout goal for the streak tile (#222), on the device like the progression settings. */
export const loadWeeklyGoal = (): number => parseWeeklyGoal(store?.getItemSync(WEEKLY_GOAL_STORAGE_KEY) ?? null);

/** Which goal applied from which week (ADR 021). */
export const loadGoalHistory = (): GoalPeriod[] => parseGoalHistory(store?.getItemSync(GOAL_HISTORY_STORAGE_KEY) ?? null, loadWeeklyGoal());

/** The new goal counts from the current week; earlier weeks keep the goal they had. */
export function saveWeeklyGoal(goal: number): void {
  store?.setItemSync(GOAL_HISTORY_STORAGE_KEY, JSON.stringify(changeGoal(loadGoalHistory(), goal, new Date())));
  store?.setItemSync(WEEKLY_GOAL_STORAGE_KEY, String(goal));
}

/** Weight step of the −/+ buttons in the set editor (#207), on the device. */
export const loadWeightStep = (): number => parseWeightStep(store?.getItemSync(WEIGHT_STEP_STORAGE_KEY) ?? null);

export function saveWeightStep(step: number): void {
  store?.setItemSync(WEIGHT_STEP_STORAGE_KEY, String(step));
}

/** Body drawing of the muscle map (#147), on the device. */
export const loadBodyGender = (): BodyGender => parseBodyGender(store?.getItemSync(BODY_GENDER_STORAGE_KEY) ?? null);

export function saveBodyGender(gender: BodyGender): void {
  store?.setItemSync(BODY_GENDER_STORAGE_KEY, gender);
}
