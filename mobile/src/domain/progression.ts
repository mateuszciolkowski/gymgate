import type { SetupKey } from "./machineRatio";
import { formatNumber } from "./numberFormat";
import { primaryMuscles } from "./primaryMuscles";

/**
 * Progression assistant (ADR 020, #125): speaks up only when this workout should get more weight, a set or a rep.
 * Sources and thresholds: docs/research/progression-suggestions.md.
 * The PWA has the same module in `frontend/src/utils/progression.ts`; both are checked by
 * `shared/parity/progression.json`.
 */
export type CountedSets = "heaviest" | "all";

/** The rep range and the counted sets: what the settings modal edits. */
export interface ProgressionRange {
  repMin: number;
  repMax: number;
  /** Which sets of the previous session decide a weight increase: only the heaviest ones (warm-ups ignored) or all. */
  countedSets: CountedSets;
  /** Whether a stalled exercise may get one more set (#294); off leaves only weight and reps. */
  extraSets: boolean;
  /** Planned working sets of the exercise (#304); the extra-set advice stops one above it. Missing = `DEFAULT_SETS`. */
  targetSets?: number;
}

export interface RepRange {
  repMin: number;
  repMax: number;
}

export interface ProgressionSettings extends ProgressionRange {
  /** The "Sugerowane" chip is shown only when the user switched suggestions on in the menu; off by default (#138). */
  enabled: boolean;
  /** Rep ranges the user set for single exercises (#137), by exercise id; the rest use the default of their kind. */
  ranges: Record<string, RepRange>;
  /** One range for every exercise without its own (#432, ADR 072); null = the default of each exercise. */
  commonRange: RepRange | null;
  /** The user's usual number of working sets (#304), 1–`MAX_SETS_SETTING`. */
  defaultSets: number;
  /** Set counts the user set for single exercises (#304), by exercise id; the rest use `defaultSets`. */
  sets: Record<string, number>;
  /** Suggestions for bodyweight exercises count the logged body weight (ADR 039); on by default. */
  useBodyWeight: boolean;
}

export interface SuggestedSet {
  weight: string;
  reps: number;
}

interface LoggedSet {
  setNumber: number;
  weight: string;
  repetitions: number;
}

export const DEFAULT_SETS = 3;
export const MAX_SETS_SETTING = 10;
export const DEFAULT_PROGRESSION: ProgressionSettings = { enabled: false, repMin: 8, repMax: 12, countedSets: "heaviest", extraSets: true, ranges: {}, commonRange: null, defaultSets: DEFAULT_SETS, sets: {}, useBodyWeight: true };
export const MAX_REPS_SETTING = 50;
/** Device-level key (localStorage in the PWA, expo-sqlite/kv-store in the app), like the theme. */
export const PROGRESSION_STORAGE_KEY = "progression";

const formatWeight = (kg: number) => String(Number(kg.toFixed(2)));

export function isValidProgressionSettings(s: ProgressionRange): boolean {
  return (
    Number.isInteger(s.repMin) &&
    Number.isInteger(s.repMax) &&
    s.repMin >= 1 &&
    s.repMax >= s.repMin &&
    s.repMax <= MAX_REPS_SETTING &&
    (s.countedSets === "heaviest" || s.countedSets === "all") &&
    typeof s.extraSets === "boolean"
  );
}

export const isValidRepRange = (r: RepRange): boolean =>
  Number.isInteger(r.repMin) && Number.isInteger(r.repMax) && r.repMin >= 1 && r.repMax >= r.repMin && r.repMax <= MAX_REPS_SETTING;

/** Choices of "Zakres powtórzeń" in "Ustawienia sugestii" (#432); null = "Wg ćwiczenia". */
export const COMMON_RANGES: Array<RepRange | null> = [null, { repMin: 4, repMax: 6 }, { repMin: 6, repMax: 8 }, { repMin: 8, repMax: 12 }, { repMin: 12, repMax: 15 }];
export const rangeLabel = (r: RepRange | null): string => (r ? `${r.repMin}–${r.repMax}` : "Wg ćwiczenia");

function parseRange(raw: unknown): RepRange | null {
  const r = raw as Partial<RepRange> | null | undefined;
  const range = { repMin: Number(r?.repMin), repMax: Number(r?.repMax) };
  return isValidRepRange(range) ? range : null;
}

/** Only valid entries survive: a broken one falls back to the exercise's default. */
function parseRanges(raw: unknown): Record<string, RepRange> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const ranges: Record<string, RepRange> = {};
  for (const [id, r] of Object.entries(raw as Record<string, Partial<RepRange> | null>)) {
    const range = parseRange(r);
    if (range) ranges[id] = range;
  }
  return ranges;
}

export const isValidSetCount = (n: number): boolean => Number.isInteger(n) && n >= 1 && n <= MAX_SETS_SETTING;

/** Only valid set counts survive (#304). */
function parseSets(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw as Record<string, unknown>).filter(([, n]) => isValidSetCount(Number(n))).map(([id, n]) => [id, Number(n)]));
}

/** Stored JSON → settings; anything missing or invalid falls back to the defaults. */
export function parseProgressionSettings(raw: string | null): ProgressionSettings {
  if (!raw) return DEFAULT_PROGRESSION;
  try {
    const parsed = { ...DEFAULT_PROGRESSION, ...(JSON.parse(raw) as Partial<ProgressionSettings>) };
    const enabled = parsed.enabled === true;
    const extraSets = parsed.extraSets !== false;
    const ranges = parseRanges(parsed.ranges);
    const commonRange = parseRange(parsed.commonRange);
    const defaultSets = isValidSetCount(Number(parsed.defaultSets)) ? Number(parsed.defaultSets) : DEFAULT_SETS;
    const sets = parseSets(parsed.sets);
    const useBodyWeight = parsed.useBodyWeight !== false;
    if (!isValidProgressionSettings({ ...parsed, extraSets })) return { ...DEFAULT_PROGRESSION, enabled, extraSets, ranges, commonRange, defaultSets, sets, useBodyWeight };
    return { ...parsed, enabled, extraSets, ranges, commonRange, defaultSets, sets, useBodyWeight };
  } catch {
    return DEFAULT_PROGRESSION;
  }
}

/** Default rep ranges (ADR 030): heavy 6–8 (free weight, plate-loaded, multi-joint bodyweight), light 8–12 (machine, cable, the rest). */
export const COMPOUND_RANGE: RepRange = { repMin: 6, repMax: 8 };
export const ISOLATION_RANGE: RepRange = { repMin: 8, repMax: 12 };
/** Equipment that decides the default range by itself; bodyweight and unset equipment follow the exercise kind. */
const HEAVY_EQUIPMENT = new Set(["FREE_WEIGHT", "PLATE_LOADED"]);
const LIGHT_EQUIPMENT = new Set(["MACHINE", "CABLE"]);
/** Muscles that only help (grip, neck, core stabilisers): they do not make an exercise multi-joint. */
const HELPER_MUSCLES = new Set(["FOREARMS", "NECK", "HIP_FLEXORS", "OBLIQUES", "ADDUCTORS"]);

/** Multi-joint when it works two or more main muscle groups (curl = biceps + forearms stays single-joint). */
export const isCompound = (muscleGroups: readonly string[]): boolean =>
  muscleGroups.filter((m) => !HELPER_MUSCLES.has(m)).length >= 2;

/** The range the assistant uses for one exercise: the user's own, else their common one (ADR 072), else the default by equipment, then by kind (stored, else derived). */
export function exerciseRepRange(
  exercise: { id: string; muscleGroups: readonly string[]; compound?: boolean | null; equipment?: string | null },
  { ranges, commonRange }: Pick<ProgressionSettings, "ranges" | "commonRange">,
): RepRange & { compound: boolean; custom: boolean } {
  const compound = exercise.compound ?? isCompound(exercise.muscleGroups);
  const equipment = exercise.equipment ?? "";
  const heavy = HEAVY_EQUIPMENT.has(equipment) || (!LIGHT_EQUIPMENT.has(equipment) && compound);
  const own = ranges[exercise.id];
  return { ...(own ?? commonRange ?? (heavy ? COMPOUND_RANGE : ISOLATION_RANGE)), compound, custom: own !== undefined };
}

/** Planned working sets of one exercise (#304): the user's own count, else their default. */
export function exerciseTargetSets(exerciseId: string, settings: Pick<ProgressionSettings, "defaultSets" | "sets">): { sets: number; custom: boolean } {
  const own = settings.sets[exerciseId];
  return { sets: own ?? settings.defaultSets, custom: own !== undefined };
}

/** Weekly sets per muscle below which a stalled exercise gets one more set (ACSM 2026: hypertrophy from about 10). */
export const WEEKLY_SETS_TARGET = 10;
/** After a longer break the last results say little about today. */
const MAX_BREAK_DAYS = 28;
/** After this many days without any workout strength may have dropped: hold the level (#294). */
export const MAX_REST_DAYS = 10;
/** Total reps may differ this much between level sessions: day-to-day noise, not progress. */
const REPS_NOISE = 1;
const DAY_MS = 86_400_000;

export interface ExerciseHistory {
  /** Sets of up to three previous sessions, newest first. */
  sessions: LoggedSet[][];
  /** Sets of the least trained primary muscle in the 7 days up to the last session (secondary = half); null when unknown. */
  weeklySets: number | null;
  daysSinceLast: number;
  /** Days since the last workout of any kind before the current one. */
  daysSinceLastWorkout: number;
}

/** `weight` and `sets` (working sets) are what to do in this workout; `reps` only comes with a new weight. */
export type ProgressionAdvice =
  | { kind: "weight"; weight: string; reps: number; sets: number }
  | { kind: "reps"; weight: string; sets: number }
  | { kind: "set"; weight: string; sets: number };

interface HistoryWorkout {
  id: string;
  workoutDate: string;
  /** Read only by `setupOf` (#304). */
  gymId?: string | null;
  items: Array<{
    exerciseId: string;
    gymMachineId?: string | null;
    usualRatio?: boolean;
    exercise: { muscleGroups: readonly string[]; primaryMuscleGroups?: readonly string[] | null };
    sets: LoggedSet[];
  }>;
}

/** What the assistant needs to know about each exercise done before `current`; with both setup callbacks only sessions on the current machine setup count (#304). */
export function exerciseHistory(
  workouts: HistoryWorkout[],
  current: { id: string; workoutDate: string },
  setupOf?: (workout: HistoryWorkout, item: HistoryWorkout["items"][number]) => SetupKey,
  currentSetupOf?: (exerciseId: string) => SetupKey,
): Map<string, ExerciseHistory> {
  const now = Date.parse(current.workoutDate);
  const past = workouts
    .filter((w) => w.id !== current.id && Date.parse(w.workoutDate) <= now)
    .sort((a, b) => Date.parse(b.workoutDate) - Date.parse(a.workoutDate));

  const weeklySets = (muscle: string, until: number) =>
    past
      .filter((w) => Date.parse(w.workoutDate) <= until && Date.parse(w.workoutDate) > until - 7 * DAY_MS)
      .flatMap((w) => w.items)
      .reduce((sum, i) => {
        if (primaryMuscles(i.exercise).includes(muscle)) return sum + i.sets.length;
        return i.exercise.muscleGroups.includes(muscle) ? sum + i.sets.length / 2 : sum;
      }, 0);

  const result = new Map<string, ExerciseHistory>();
  const daysSinceLastWorkout = past.length > 0 ? Math.floor((now - Date.parse(past[0]!.workoutDate)) / DAY_MS) : 0;
  for (const w of past) {
    for (const item of w.items) {
      if (item.sets.length === 0) continue;
      if (setupOf && currentSetupOf && setupOf(w, item) !== currentSetupOf(item.exerciseId)) continue;
      const sets = [...item.sets]
        .sort((a, b) => a.setNumber - b.setNumber)
        .map(({ setNumber, weight, repetitions }) => ({ setNumber, weight, repetitions }));
      const known = result.get(item.exerciseId);
      if (known) {
        if (known.sessions.length < 3) known.sessions.push(sets);
        continue;
      }
      const at = Date.parse(w.workoutDate);
      const muscles = primaryMuscles(item.exercise);
      result.set(item.exerciseId, {
        sessions: [sets],
        weeklySets: muscles.length > 0 ? Math.min(...muscles.map((m) => weeklySets(m, at))) : null,
        daysSinceLast: Math.floor((now - at) / DAY_MS),
        daysSinceLastWorkout,
      });
    }
  }
  return result;
}

const topWeight = (sets: LoggedSet[]) => Math.max(...sets.map((s) => Number(s.weight)));

function workingSets(sets: LoggedSet[], counted: CountedSets): LoggedSet[] {
  const top = topWeight(sets);
  return counted === "heaviest" ? sets.filter((s) => Number(s.weight) === top) : sets;
}

/**
 * What to add in this workout, or null: keep the level (still improving, a worse session, a long break from this
 * exercise or `MAX_REST_DAYS` without any workout, no data).
 * 1. weight: every working set at `repMax` in two sessions running, or above it in the last one, and the estimated
 *    1RM (Epley) still gives `repMin` reps after the step;
 * 2. one set (when `extraSets` is on): three level sessions, few weekly sets for the muscle and at most `targetSets` working sets;
 * 3. one rep: two level sessions.
 * `bodyKg` (bodyweight exercises with a logged body weight, ADR 039): the 1RM check counts body weight + added load, so
 * a first added load can be advised from 0 kg and a light person gets it later than a heavy one.
 */
export function progressionAdvice(history: ExerciseHistory | undefined, settings: ProgressionRange, step: number, bodyKg: number | null = null): ProgressionAdvice | null {
  if (!history || history.sessions.length === 0 || history.daysSinceLast > MAX_BREAK_DAYS) return null;
  if (history.daysSinceLastWorkout >= MAX_REST_DAYS) return null;
  const [last, previous, older] = history.sessions.map((sets) => {
    const working = workingSets(sets, settings.countedSets);
    return {
      top: topWeight(sets),
      count: working.length,
      minReps: Math.min(...working.map((s) => s.repetitions)),
      totalReps: working.reduce((sum, s) => sum + s.repetitions, 0),
    };
  });
  const worse = previous && (last.top < previous.top || (last.top === previous.top && last.totalReps < previous.totalReps - REPS_NOISE));
  if (worse) return null;

  const weight = formatWeight(last.top);
  const topTwice = previous?.top === last.top && previous.minReps >= settings.repMax && last.minReps >= settings.repMax;
  const base = last.top + (bodyKg ?? 0);
  const stepFits = base * (1 + last.minReps / 30) >= (base + step) * (1 + settings.repMin / 30);
  if ((last.top > 0 || bodyKg !== null) && stepFits && (topTwice || last.minReps > settings.repMax)) {
    return { kind: "weight", weight: formatWeight(last.top + step), reps: settings.repMin, sets: last.count };
  }

  const level = (a: typeof last, b: typeof last | undefined) =>
    b !== undefined && a.top === b.top && Math.abs(a.totalReps - b.totalReps) <= REPS_NOISE;
  if (!level(last, previous)) return null;
  if (settings.extraSets && level(previous, older) && history.weeklySets !== null && history.weeklySets < WEEKLY_SETS_TARGET && last.count <= (settings.targetSets ?? DEFAULT_SETS)) {
    return { kind: "set", weight, sets: last.count + 1 };
  }
  return { kind: "reps", weight, sets: last.count };
}

/** Values for set `setNumber` under the advice; null when they stay as last time. */
export function suggestedSet(advice: ProgressionAdvice, last: LoggedSet[], setNumber: number, settings: ProgressionRange): SuggestedSet | null {
  if (advice.kind === "set") return null;
  if (advice.kind === "weight") return { weight: advice.weight, reps: advice.reps };
  const working = workingSets(last, settings.countedSets);
  const base = working.find((s) => s.setNumber === setNumber) ?? working[working.length - 1]!;
  const allAtTop = Number(advice.weight) <= 0 || working.every((s) => s.repetitions >= settings.repMax);
  const reps = allAtTop ? base.repetitions + 1 : Math.max(base.repetitions, Math.min(base.repetitions + 1, settings.repMax));
  return { weight: formatWeight(Number(base.weight)), reps };
}

/** Polish title and reason of the advice. */
export function adviceText(advice: ProgressionAdvice, weeklySets: number | null): { title: string; text: string } {
  const kg = `${formatNumber(advice.weight)} kg`;
  if (advice.kind === "weight") {
    return {
      title: "Dołóż ciężar",
      text: `Zrób ${advice.sets} × ${kg} × ${advice.reps} powt. Ostatnio każda seria doszła do góry zakresu.`,
    };
  }
  if (advice.kind === "set") {
    return {
      title: "Dołóż 1 serię",
      text: `Wynik stoi od trzech treningów. Zrób ${advice.sets} ${advice.sets >= 5 ? "serii" : "serie"} zamiast ${advice.sets - 1}. Serie na tę partię w tygodniu: ${formatNumber(weeklySets ?? 0)}, cel to ok. ${WEEKLY_SETS_TARGET}.`,
    };
  }
  const stay = Number(advice.weight) > 0 ? `Zostań przy ${kg} i zrób` : "Zrób";
  return { title: "Dołóż 1 powtórzenie", text: `Ostatnie dwa treningi dały podobny wynik. ${stay} o 1 powtórzenie więcej.` };
}

export type ProgressionSettingKey = "commonRange" | "enabled" | "countedSets" | "defaultSets" | "extraSets" | "useBodyWeight";

export interface SettingDescription {
  /** One short sentence: what the app does at this value. */
  summary: string;
  /** Optional numeric example, starts with "Np.". */
  example?: string;
}

/**
 * Polish description of what the assistant does with one setting at the chosen value (#331): a one-sentence summary and an optional example.
 * Mirrors the rules in `progressionAdvice`; the app has the same function, both checked by `shared/parity/progression.json`.
 */
export function progressionSettingDescription(
  key: ProgressionSettingKey,
  settings: Pick<ProgressionSettings, "enabled" | "countedSets" | "defaultSets" | "extraSets" | "useBodyWeight" | "commonRange">,
): SettingDescription {
  switch (key) {
    case "commonRange":
      return {
        summary: settings.commonRange
          ? `Każde ćwiczenie w zakresie ${rangeLabel(settings.commonRange)} powtórzeń.`
          : "Zakres według sprzętu: wolny ciężar i talerze 6–8, stos i wyciąg 8–12, masa ciała 6–8 (wielostawowe) lub 8–12.",
        example: "Własny zakres ustawiony przy ćwiczeniu zawsze ma pierwszeństwo.",
      };
    case "enabled":
      return settings.enabled
        ? { summary: "Aplikacja podpowie ciężar, serię lub powtórzenie, gdy wynik na to pozwala." }
        : { summary: "Aplikacja nic nie podpowiada, przy ćwiczeniu widzisz tylko poprzedni trening." };
    case "countedSets":
      return settings.countedSets === "heaviest"
        ? {
            summary: "Liczą się tylko najcięższe serie, rozgrzewka nie blokuje podwyżki.",
            example: "Np. rozgrzewka 40 kg × 5 i serie 60 kg × 8 (zakres 6–8) dwa razy z rzędu: propozycja 62,5 kg.",
          }
        : {
            summary: "Liczą się wszystkie serie, także rozgrzewka.",
            example: "Np. rozgrzewka 40 kg × 5 i serie 60 kg × 8 (zakres 6–8): ciężar zostaje 60 kg.",
          };
    case "defaultSets": {
      const n = settings.defaultSets;
      const planned = `Planujesz ${n} ${n >= 5 ? "serii" : "serie"}`;
      return settings.extraSets
        ? {
            summary: `${planned}, dodatkowa seria ma najwyżej ${n + 1}.`,
            example: `Np. przy ${n} seriach możesz dostać propozycję ${n + 1}, przy ${n + 1} już nie.`,
          }
        : { summary: `${planned}. Dodatkowa seria jest wyłączona, więc to nic nie zmienia.` };
    }
    case "extraSets":
      return settings.extraSets
        ? {
            summary: "Gdy wynik stoi, a na partię jest mało serii w tygodniu, podpowie 1 serię więcej.",
            example: "Np. 4 serie zamiast 3.",
          }
        : {
            summary: "Aplikacja podpowie tylko ciężar albo powtórzenie.",
            example: "Np. gdy wynik stoi: 1 powtórzenie więcej zamiast serii.",
          };
    case "useBodyWeight":
      return settings.useBodyWeight
        ? {
            summary: "Przy ćwiczeniach z masą ciała do ciężaru wlicza się Twoja waga.",
            example: "Np. 80 kg wagi i 10 kg dodatku to 90 kg, dodatek można zaproponować już od 0 kg.",
          }
        : {
            summary: "Przy ćwiczeniach z masą ciała liczy się tylko dodany ciężar.",
            example: "Np. 10 kg dodatku to 10 kg, bez dodatku są tylko propozycje powtórzeń.",
          };
  }
}
