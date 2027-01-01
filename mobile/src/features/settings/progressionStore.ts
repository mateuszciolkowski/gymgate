import { parseTourSeen, tourStorageKey, type TourMark } from "@/domain/tour";
import { BODY_GENDER_STORAGE_KEY, parseBodyGender, type BodyGender } from "@/domain/muscleLoad";
import { hintChange, hintSettingsOf, joinHintChanges, missingHints, type HintChange } from "@/domain/hintSettings";
import { adoptTraining, TRAINING_KEYS, TRAINING_STORAGE_KEYS, trainingText, type TrainingChange, type TrainingKey, type TrainingSettings } from "@/domain/trainingSettings";
import { DEFAULT_PROGRESSION, parseProgressionSettings, PROGRESSION_STORAGE_KEY, rangeLabel, type ProgressionSettings, type RepRange } from "@/domain/progression";
import { GOAL_HISTORY_STORAGE_KEY, parseGoalHistory, parseWeeklyGoal, WEEKLY_GOAL_STORAGE_KEY, type GoalPeriod } from "@/domain/weeklyStreak";
import { parseWeightStep, WEIGHT_STEP_STORAGE_KEY } from "@/domain/setStep";
import { parseRestEnabled, parseRestSeconds, REST_SECONDS_STORAGE_KEY, REST_TIMER_STORAGE_KEY, REST_VIBRATION_STORAGE_KEY } from "@/domain/restTimer";
import { parseWeightTracking, WEIGHT_TRACKING_STORAGE_KEY } from "@/domain/bodyWeight";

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

/**
 * Hint settings: this device's copy is what the screens read, the account's is the shared one (ADR 149). A change is
 * used at once and waits under WAITING_KEY until it reached the account.
 */
const WAITING_KEY = "progression:waiting";
/** Whose settings this device holds, so another account on it never gets them. */
const OWNER_KEY = "progression:owner";
let onHintChange: (() => void) | null = null;

export function loadProgressionSettings(): ProgressionSettings {
  return parseProgressionSettings(store?.getItemSync(PROGRESSION_STORAGE_KEY) ?? null);
}

export function waitingHints(): HintChange | null {
  const raw = store?.getItemSync(WAITING_KEY) ?? null;
  return raw ? (JSON.parse(raw) as HintChange) : null;
}

const keepWaiting = (change: HintChange | null) => store?.setItemSync(WAITING_KEY, change ? JSON.stringify(change) : "");

export function saveProgressionSettings(settings: ProgressionSettings): void {
  const change = hintChange(loadProgressionSettings(), settings);
  store?.setItemSync(PROGRESSION_STORAGE_KEY, JSON.stringify(settings));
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
export const ownsHints = (userId: string): boolean => store?.getItemSync(OWNER_KEY) === userId;

/** Takes the account's settings over. The first time, what only this device knows goes to the account. */
export function adoptAccountHints(userId: string, account: HintChange | null): void {
  const owner = store?.getItemSync(OWNER_KEY) ?? null;
  if (owner && owner !== userId) {
    keepWaiting(null);
    store?.setItemSync(PROGRESSION_STORAGE_KEY, "");
  }
  const missing = account && !owner ? missingHints(account, loadProgressionSettings()) : null;
  if (missing) keepWaiting(joinHintChanges(missing, waitingHints()));
  if (account) store?.setItemSync(PROGRESSION_STORAGE_KEY, JSON.stringify(hintSettingsOf(account, waitingHints())));
  else keepWaiting(hintChange(DEFAULT_PROGRESSION, loadProgressionSettings()));
  store?.setItemSync(OWNER_KEY, userId);
}

/** Training settings (ADR 173): the same way as the hint settings, but each key on its own. */
const TRAINING_WAITING_KEY = "training:waiting";

export function waitingTraining(): TrainingChange | null {
  const raw = store?.getItemSync(TRAINING_WAITING_KEY) ?? null;
  return raw ? (JSON.parse(raw) as TrainingChange) : null;
}

const keepTrainingWaiting = (change: TrainingChange | null) => store?.setItemSync(TRAINING_WAITING_KEY, change ? JSON.stringify(change) : "");

/** A setting changed here: used at once, and waits until the account has it. */
export function saveTraining<K extends TrainingKey>(key: K, value: TrainingSettings[K]): void {
  store?.setItemSync(TRAINING_STORAGE_KEYS[key], trainingText(value));
  keepTrainingWaiting({ ...waitingTraining(), [key]: value });
  onHintChange?.();
}

/** After `sent` reached the account; a change made meanwhile keeps waiting. */
export function trainingSent(sent: TrainingChange): void {
  if (JSON.stringify(waitingTraining()) === JSON.stringify(sent)) keepTrainingWaiting(null);
}

/** Call before `adoptAccountHints`, which marks the device as this account's: settings of another account are dropped, not sent. */
export function adoptAccountTraining(userId: string, account: TrainingChange | null): void {
  const owner = store?.getItemSync(OWNER_KEY) ?? null;
  if (owner && owner !== userId) {
    keepTrainingWaiting(null);
    for (const key of TRAINING_KEYS) store?.setItemSync(TRAINING_STORAGE_KEYS[key], "");
  }
  const stored = Object.fromEntries(TRAINING_KEYS.map((key) => [key, store?.getItemSync(TRAINING_STORAGE_KEYS[key]) ?? null]));
  const { use, waiting } = adoptTraining(account, waitingTraining(), stored);
  for (const key of TRAINING_KEYS) if (use[key] !== undefined) store?.setItemSync(TRAINING_STORAGE_KEYS[key], trainingText(use[key]!));
  keepTrainingWaiting(waiting);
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
  const goal = store?.getItemSync(WEEKLY_GOAL_STORAGE_KEY) ?? null;
  return goal ? parseGoalHistory(store?.getItemSync(GOAL_HISTORY_STORAGE_KEY) ?? null, parseWeeklyGoal(goal)) : null;
}

/** After the goals of this device were sent to the account. */
export function clearDeviceGoals(): void {
  store?.setItemSync(WEEKLY_GOAL_STORAGE_KEY, "");
  store?.setItemSync(GOAL_HISTORY_STORAGE_KEY, "");
}

/** Which goal applied from which week (ADR 021): the account's list, or this device's until the account has one. */
export const goalHistory = (account: GoalPeriod[] | null | undefined): GoalPeriod[] => account ?? deviceGoals() ?? [{ week: 0, goal: 1 }];

/** What the guide for a new user has shown (ADR 100), on the device, per account. */
export const loadTourSeen = (userId: string): TourMark[] => parseTourSeen(store?.getItemSync(tourStorageKey(userId)) ?? null);

export function saveTourSeen(userId: string, seen: readonly TourMark[]): void {
  store?.setItemSync(tourStorageKey(userId), JSON.stringify(seen));
}

/** Weight step of the −/+ buttons in the set editor (#207). */
export const loadWeightStep = (): number => parseWeightStep(store?.getItemSync(WEIGHT_STEP_STORAGE_KEY) ?? null);

export const saveWeightStep = (step: number): void => saveTraining("weightStep", step);

/** Body drawing of the muscle map (#147), on the device. */
export const loadBodyGender = (): BodyGender => parseBodyGender(store?.getItemSync(BODY_GENDER_STORAGE_KEY) ?? null);

export function saveBodyGender(gender: BodyGender): void {
  store?.setItemSync(BODY_GENDER_STORAGE_KEY, gender);
}

/** "Zapisywanie wagi" (ADR 053): the weight log and weight in suggestions. */
export const loadWeightTracking = (hasLog: boolean): boolean => parseWeightTracking(store?.getItemSync(WEIGHT_TRACKING_STORAGE_KEY) ?? null, hasLog);

export const saveWeightTracking = (on: boolean): void => saveTraining("weightTracking", on);

/** One-off answers kept on the device (#304), e.g. "machineAsked:<itemId>", "machineHintOff:<itemId>". */
export const loadDeviceFlag = (key: string): boolean => store?.getItemSync(key) === "1";

export function saveDeviceFlag(key: string): void {
  store?.setItemSync(key, "1");
}

/** A one-off choice kept on the device, e.g. `machineDecision:<item>` (#333). */
export const loadDeviceValue = (key: string): string | null => store?.getItemSync(key) ?? null;

export function saveDeviceValue(key: string, value: string): void {
  store?.setItemSync(key, value);
}

/** Rest timer between sets (#339): on/off and the default length. */
export const loadRestEnabled = (): boolean => parseRestEnabled(store?.getItemSync(REST_TIMER_STORAGE_KEY) ?? null);

export const saveRestEnabled = (on: boolean): void => saveTraining("restEnabled", on);

/** Vibration at the end of a countdown (#639), on the device, off until switched on. */
export const loadRestVibration = (): boolean => parseRestEnabled(store?.getItemSync(REST_VIBRATION_STORAGE_KEY) ?? null);

export function saveRestVibration(on: boolean): void {
  store?.setItemSync(REST_VIBRATION_STORAGE_KEY, on ? "1" : "0");
}

export const loadRestSeconds = (): number => parseRestSeconds(store?.getItemSync(REST_SECONDS_STORAGE_KEY) ?? null);

export const saveRestSeconds = (seconds: number): void => saveTraining("restSeconds", seconds);
