import { applyBodyWeight, type BodyWeight } from "./bodyWeight";
import type { GymLike } from "./gymSearch";
import { joinHintChanges, type HintChange } from "./hintSettings";
import { formatNumber } from "./numberFormat";
import { setsWord, workoutsWord } from "./formatters";
import type { RepRange } from "./progression";
import type { TrainingChange } from "./trainingSettings";
import { localDayNumber, weekIndex, type GoalPeriod } from "./weeklyStreak";

/**
 * Training settings of another person, changed by a coach or an admin (ADR 174, 175). The same file is in both clients;
 * fixture `shared/parity/personSettings.json`.
 */
export interface PersonSettings {
  /** Only what was ever set; a missing key = the default, or a value the person's device has not sent yet. */
  hintSettings: HintChange | null;
  trainingSettings: TrainingChange | null;
  weeklyGoals: GoalPeriod[] | null;
  timedExercises: Record<string, boolean> | null;
  /** Absent = may not be seen. `own`: gyms only that person sees. */
  gym?: { defaultGym: { id: string; name: string } | null; own: GymLike[] };
  /** Absent = may not be seen. */
  bodyWeights?: BodyWeight[];
}

/** What is sent: only the change. */
export interface SettingsChange {
  hintSettings?: HintChange;
  trainingSettings?: TrainingChange;
  weeklyGoals?: GoalPeriod[];
  exerciseTimed?: { exerciseId: string; timed: boolean };
  defaultGymId?: string | null;
  bodyWeight?: { date: string; kg: number | null };
}

/** One changed setting as the server tells it. */
export interface SettingChange {
  key: string;
  exerciseName?: string;
  /** Day of a weight entry, YYYY-MM-DD. */
  date?: string;
  before: unknown;
  after: unknown;
}

export interface SettingsNotice {
  id: string;
  coachName: string;
  changes: SettingChange[];
  createdAt: string;
}

/** The settings with a change the server has not confirmed yet. */
export function withChange(settings: PersonSettings, { hintSettings, trainingSettings, weeklyGoals, exerciseTimed, defaultGymId, bodyWeight }: SettingsChange): PersonSettings {
  return {
    hintSettings: hintSettings ? joinHintChanges(settings.hintSettings, hintSettings) : settings.hintSettings,
    trainingSettings: trainingSettings ? { ...settings.trainingSettings, ...trainingSettings } : settings.trainingSettings,
    weeklyGoals: weeklyGoals
      ? [...(settings.weeklyGoals ?? []).filter((g) => !weeklyGoals.some((n) => n.week === g.week)), ...weeklyGoals].sort((a, b) => a.week - b.week)
      : settings.weeklyGoals,
    timedExercises: exerciseTimed ? { ...settings.timedExercises, [exerciseTimed.exerciseId]: exerciseTimed.timed } : settings.timedExercises,
    // Only its id is known here; the server's answer brings the name.
    ...(settings.gym && { gym: defaultGymId === undefined ? settings.gym : { ...settings.gym, defaultGym: defaultGymId ? { id: defaultGymId, name: "" } : null } }),
    ...(settings.bodyWeights && { bodyWeights: bodyWeight ? applyBodyWeight(settings.bodyWeights, bodyWeight) : settings.bodyWeights }),
  };
}

/** The goal from this week on; a person without any had one workout a week until now. */
export function goalChange(goals: readonly GoalPeriod[] | null, goal: number, now: Date, timeZone?: string): SettingsChange {
  const thisWeek = { week: weekIndex(localDayNumber(now, timeZone)), goal };
  return { weeklyGoals: goals?.length ? [thisWeek] : [{ week: 0, goal: 1 }, thisWeek] };
}

const onOff = (name: string, ending: "y" | "a" | "e") => (on: unknown) => `${name}: ${on ? "włączon" : "wyłączon"}${ending}`;
const range = (r: unknown) => `${(r as RepRange).repMin}-${(r as RepRange).repMax}`;

/** 08.12.2026 */
export const dayLabel = (date: string) => date.split("-").reverse().join(".");

const LINES: Record<string, (after: unknown) => string> = {
  enabled: onOff("Podpowiedzi ciężaru", "e"),
  pace: (v) => `Kiedy podpowiadać: ${v === "often" ? "częściej" : "tylko pewne"}`,
  addWeight: onOff("Podpowiedź „Większy ciężar”", "a"),
  addReps: onOff("Podpowiedź „Więcej powtórzeń”", "a"),
  extraSets: onOff("Podpowiedź „Dodatkowa seria”", "a"),
  lighter: onOff("Podpowiedź „Powrót i lżejszy start”", "a"),
  commonRange: (v) => `Zakres powtórzeń: ${v ? range(v) : "auto"}`,
  defaultSets: (v) => `Liczba serii: ${v}`,
  useBodyWeight: onOff("Doliczanie wagi ciała", "e"),
  reserve: onOff("Zapas powtórzeń", "y"),
  warmUp: onOff("Serie rozgrzewkowe", "e"),
  plates: onOff("Talerze na sztangę", "e"),
  restEnabled: onOff("Odliczanie przerwy", "e"),
  restSeconds: (v) => `Czas przerwy: ${v} s`,
  weightTracking: onOff("Zapisywanie wagi", "e"),
  weightStep: (v) => `Przyciski − i +: co ${formatNumber(Number(v))} kg`,
  statsUnit: (v) => `Jednostka w statystykach: ${v}`,
  defaultGym: (v) => `Domyślna siłownia: ${(v as { name: string } | null)?.name ?? "brak"}`,
  weeklyGoal: (v) => `Cel tygodniowy: ${v} ${workoutsWord(Number(v))}`,
};
const EXERCISE_LINES: Record<string, (after: unknown) => string> = {
  ranges: (v) => (v ? `${range(v)} powtórzeń` : "domyślny zakres powtórzeń"),
  sets: (v) => (v ? `${v} ${setsWord(Number(v))}` : "domyślna liczba serii"),
  muted: (v) => `podpowiedzi ${v ? "wyłączone" : "włączone"}`,
  timed: (v) => `zapis ${v ? "w czasie" : "w powtórzeniach"}`,
};

/** Each change in words; a setting this version does not know is left out. */
export const settingsLines = (changes: readonly SettingChange[]): string[] =>
  changes.flatMap(({ key, exerciseName, date, after }) => {
    if (key === "bodyWeight" && date) return [`Waga ${dayLabel(date)}: ${after === null ? "wpis usunięty" : `${formatNumber(Number(after), 1)} kg`}`];
    const text = exerciseName ? EXERCISE_LINES[key] : LINES[key];
    return text ? [exerciseName ? `${exerciseName}: ${text(after)}` : text(after)] : [];
  });
