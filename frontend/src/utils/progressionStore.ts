import { parseTourSeen, tourStorageKey, type TourMark } from "./tour";
import { BODY_GENDER_STORAGE_KEY, parseBodyGender, type BodyGender } from "./muscleLoad";
import { hintChange, hintSettingsOf, joinHintChanges, type HintChange } from "./hintSettings";
import { DEFAULT_PROGRESSION, parseProgressionSettings, PROGRESSION_STORAGE_KEY, rangeLabel, type ProgressionSettings, type RepRange } from "./progression";
import { GOAL_HISTORY_STORAGE_KEY, parseGoalHistory, parseWeeklyGoal, WEEKLY_GOAL_STORAGE_KEY, type GoalPeriod } from "./weeklyStreak";
import { parseWeightStep, WEIGHT_STEP_STORAGE_KEY } from "./setStep";
import { parseRestSound, REST_SOUND_STORAGE_KEY } from "./restSound";
import { parseRestEnabled, parseRestSeconds, REST_SECONDS_STORAGE_KEY, REST_TIMER_STORAGE_KEY, REST_VIBRATION_STORAGE_KEY } from "./restTimer";
import { parseWeightTracking, WEIGHT_TRACKING_STORAGE_KEY } from "./bodyWeight";

/**
 * Hint settings: this device's copy is what the screens read, the account's is the shared one (ADR 149). A change is
 * used at once and waits under WAITING_KEY until it reached the account.
 */
const WAITING_KEY = "progression:waiting";
/** Whose settings this device holds, so another account on it never gets them. */
const OWNER_KEY = "progression:owner";
let onHintChange: (() => void) | null = null;

export function loadProgressionSettings(): ProgressionSettings {
  return parseProgressionSettings(localStorage.getItem(PROGRESSION_STORAGE_KEY));
}

export function waitingHints(): HintChange | null {
  const raw = localStorage.getItem(WAITING_KEY);
  return raw ? (JSON.parse(raw) as HintChange) : null;
}

const keepWaiting = (change: HintChange | null) => localStorage.setItem(WAITING_KEY, change ? JSON.stringify(change) : "");

export function saveProgressionSettings(settings: ProgressionSettings): void {
  const change = hintChange(loadProgressionSettings(), settings);
  localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(settings));
  if (!change) return;
  keepWaiting(joinHintChanges(waitingHints(), change));
  onHintChange?.();
}

/** Who sends the waiting changes to the account; called after every change. */
export function setHintListener(listener: (() => void) | null): void {
  onHintChange = listener;
}

/** After `sent` reached the account; a change made meanwhile keeps waiting. */
export function hintsSent(sent: HintChange): void {
  if (JSON.stringify(waitingHints()) === JSON.stringify(sent)) keepWaiting(null);
}

/** Whether this device's settings already belong to the account. */
export const ownsHints = (userId: string): boolean => localStorage.getItem(OWNER_KEY) === userId;

/** Takes the account's settings over; an account without any gets this device's. */
export function adoptAccountHints(userId: string, account: HintChange | null): void {
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner && owner !== userId) {
    keepWaiting(null);
    localStorage.setItem(PROGRESSION_STORAGE_KEY, "");
  }
  if (account) localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(hintSettingsOf(account, waitingHints())));
  else keepWaiting(hintChange(DEFAULT_PROGRESSION, loadProgressionSettings()));
  localStorage.setItem(OWNER_KEY, userId);
}

/** Sets or clears (null) one exercise's own rep range (#137). */
export function saveExerciseRange(exerciseId: string, range: RepRange | null): void {
  const settings = loadProgressionSettings();
  const ranges = { ...settings.ranges };
  if (range) ranges[exerciseId] = range;
  else delete ranges[exerciseId];
  saveProgressionSettings({ ...settings, ranges });
}

/** Sets or clears (null, or the user's default) one exercise's own number of working sets (#304). */
export function saveExerciseSets(exerciseId: string, n: number | null): void {
  const settings = loadProgressionSettings();
  const sets = { ...settings.sets };
  if (n !== null && n !== settings.defaultSets) sets[exerciseId] = n;
  else delete sets[exerciseId];
  saveProgressionSettings({ ...settings, sets });
}

/** Switches suggestions off (or back on) for one exercise (ADR 114); with suggestions off everywhere the stored choice stays. */
export function saveExerciseSuggests(exerciseId: string, on: boolean): void {
  const settings = loadProgressionSettings();
  if (!settings.enabled) return;
  const others = settings.muted.filter((id) => id !== exerciseId);
  saveProgressionSettings({ ...settings, muted: on ? others : [...others, exerciseId] });
}

export const progressionSummary = (s: ProgressionSettings) => `Zakres powtórzeń: ${s.commonRange ? rangeLabel(s.commonRange) : "auto"}`;

/** Goals over time kept on this device before they moved to the account (ADR 022); null when none was set here. */
export function deviceGoals(): GoalPeriod[] | null {
  const goal = localStorage.getItem(WEEKLY_GOAL_STORAGE_KEY);
  return goal ? parseGoalHistory(localStorage.getItem(GOAL_HISTORY_STORAGE_KEY), parseWeeklyGoal(goal)) : null;
}

/** After the goals of this device were sent to the account. */
export function clearDeviceGoals(): void {
  localStorage.removeItem(WEEKLY_GOAL_STORAGE_KEY);
  localStorage.removeItem(GOAL_HISTORY_STORAGE_KEY);
}

/** Which goal applied from which week (ADR 021): the account's list, or this device's until the account has one. */
export const goalHistory = (account: GoalPeriod[] | null | undefined): GoalPeriod[] => account ?? deviceGoals() ?? [{ week: 0, goal: 1 }];

/** Weight step of the −/+ buttons in the set editor (#207), on the device. */
export const loadWeightStep = (): number => parseWeightStep(localStorage.getItem(WEIGHT_STEP_STORAGE_KEY));

export function saveWeightStep(step: number): void {
  localStorage.setItem(WEIGHT_STEP_STORAGE_KEY, String(step));
}

/** What the guide for a new user has shown (ADR 100), on the device, per account. */
export const loadTourSeen = (userId: string): TourMark[] => parseTourSeen(localStorage.getItem(tourStorageKey(userId)));

export function saveTourSeen(userId: string, seen: readonly TourMark[]): void {
  localStorage.setItem(tourStorageKey(userId), JSON.stringify(seen));
}

/** Body drawing of the muscle map (#147), on the device. */
export const loadBodyGender = (): BodyGender => parseBodyGender(localStorage.getItem(BODY_GENDER_STORAGE_KEY));

export function saveBodyGender(gender: BodyGender): void {
  localStorage.setItem(BODY_GENDER_STORAGE_KEY, gender);
}

/** A one-off answer kept on the device, e.g. `machineAsked:<item>` (#304). */
export const loadDeviceFlag = (key: string): boolean => localStorage.getItem(key) === "1";

export function saveDeviceFlag(key: string): void {
  localStorage.setItem(key, "1");
}

/** A one-off choice kept on the device, e.g. `machineDecision:<item>` (#333). */
export const loadDeviceValue = (key: string): string | null => localStorage.getItem(key);

export function saveDeviceValue(key: string, value: string): void {
  localStorage.setItem(key, value);
}

/** "Zapisywanie wagi" (ADR 053), on the device: the weight log and weight in suggestions. */
export const loadWeightTracking = (hasLog: boolean): boolean => parseWeightTracking(localStorage.getItem(WEIGHT_TRACKING_STORAGE_KEY), hasLog);

export function saveWeightTracking(on: boolean): void {
  localStorage.setItem(WEIGHT_TRACKING_STORAGE_KEY, on ? "1" : "0");
}

/** Rest timer between sets (#339), on the device: on/off and the default length. */
export const loadRestEnabled = (): boolean => parseRestEnabled(localStorage.getItem(REST_TIMER_STORAGE_KEY));

export function saveRestEnabled(on: boolean): void {
  localStorage.setItem(REST_TIMER_STORAGE_KEY, on ? "1" : "0");
}

export const loadRestSeconds = (): number => parseRestSeconds(localStorage.getItem(REST_SECONDS_STORAGE_KEY));

export function saveRestSeconds(seconds: number): void {
  localStorage.setItem(REST_SECONDS_STORAGE_KEY, String(seconds));
}

/** Vibration at the end of a countdown (#639), on the device, off until switched on. */
export const loadRestVibration = (): boolean => parseRestEnabled(localStorage.getItem(REST_VIBRATION_STORAGE_KEY));

export function saveRestVibration(on: boolean): void {
  localStorage.setItem(REST_VIBRATION_STORAGE_KEY, on ? "1" : "0");
}

/** Beep at the end of the rest (#339) and of the timer (#607), on the device, on by default. */
export const loadRestSound = (): boolean => parseRestSound(localStorage.getItem(REST_SOUND_STORAGE_KEY));

export function saveRestSound(on: boolean): void {
  localStorage.setItem(REST_SOUND_STORAGE_KEY, on ? "1" : "0");
}
