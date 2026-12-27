import { parseTourSeen, tourStorageKey, type TourMark } from "@/domain/tour";
import { BODY_GENDER_STORAGE_KEY, parseBodyGender, type BodyGender } from "@/domain/muscleLoad";
import { parseProgressionSettings, PROGRESSION_STORAGE_KEY, rangeLabel, type ProgressionSettings, type RepRange } from "@/domain/progression";
import { GOAL_HISTORY_STORAGE_KEY, parseGoalHistory, parseWeeklyGoal, WEEKLY_GOAL_STORAGE_KEY, type GoalPeriod } from "@/domain/weeklyStreak";
import { parseWeightStep, WEIGHT_STEP_STORAGE_KEY } from "@/domain/setStep";
import { parseRestEnabled, parseRestSeconds, REST_SECONDS_STORAGE_KEY, REST_TIMER_STORAGE_KEY } from "@/domain/restTimer";
import { migrateSummaryStats, parseSummaryStats, parseWeightTracking, SUMMARY_STATS_MIGRATED_KEY, SUMMARY_STATS_STORAGE_KEY, WEIGHT_TRACKING_STORAGE_KEY, type SummaryStatId } from "@/domain/summaryStats";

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

/** The 3 stats of the Treningi summary card, on the device. */
export function loadSummaryStats(): SummaryStatId[] {
  if (store && store.getItemSync(SUMMARY_STATS_MIGRATED_KEY) !== "1") {
    const raw = store.getItemSync(SUMMARY_STATS_STORAGE_KEY);
    if (raw !== null) store.setItemSync(SUMMARY_STATS_STORAGE_KEY, JSON.stringify(migrateSummaryStats(parseSummaryStats(raw))));
    store.setItemSync(SUMMARY_STATS_MIGRATED_KEY, "1");
  }
  return parseSummaryStats(store?.getItemSync(SUMMARY_STATS_STORAGE_KEY) ?? null);
}

export function saveSummaryStats(ids: SummaryStatId[]): void {
  store?.setItemSync(SUMMARY_STATS_STORAGE_KEY, JSON.stringify(ids));
}

/** "Zapisywanie wagi" (ADR 053), on the device: the "Waga" tile, the weight log and weight in suggestions. */
export const loadWeightTracking = (hasLog: boolean): boolean => parseWeightTracking(store?.getItemSync(WEIGHT_TRACKING_STORAGE_KEY) ?? null, hasLog);

export function saveWeightTracking(on: boolean): void {
  store?.setItemSync(WEIGHT_TRACKING_STORAGE_KEY, on ? "1" : "0");
}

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

/** Rest timer between sets (#339), on the device: on/off and the default length. */
export const loadRestEnabled = (): boolean => parseRestEnabled(store?.getItemSync(REST_TIMER_STORAGE_KEY) ?? null);

export function saveRestEnabled(on: boolean): void {
  store?.setItemSync(REST_TIMER_STORAGE_KEY, on ? "1" : "0");
}

export const loadRestSeconds = (): number => parseRestSeconds(store?.getItemSync(REST_SECONDS_STORAGE_KEY) ?? null);

export function saveRestSeconds(seconds: number): void {
  store?.setItemSync(REST_SECONDS_STORAGE_KEY, String(seconds));
}
