import { withoutMistakes } from "./doubtfulSet";
import type { Elsewhere, SetupKey } from "./machineRatio";
import { primaryMuscles } from "./primaryMuscles";
import { repSets, workSets } from "./timedSets";

/**
 * Progression assistant (ADR 020, 114, #125): speaks up only when this workout should differ from the last one.
 * Sources and thresholds: docs/research/progression-suggestions.md.
 * The PWA has the same module in `frontend/src/utils/progression.ts`; both are checked by
 * `shared/parity/progression.json`.
 */
/** "sure" waits until two sessions say the same; "often" also speaks after one clear session (ADR 114). */
export type Pace = "sure" | "often";

/** The rep range and the kinds of advice: what the settings modal edits. */
export interface ProgressionRange {
  repMin: number;
  repMax: number;
  /** Whether a stalled exercise may get one more set (#294); off leaves only weight and reps. */
  extraSets: boolean;
  /** The other kinds of advice, each with its own switch (ADR 114): more weight, more reps, and going back or lighter. */
  addWeight: boolean;
  addReps: boolean;
  lighter: boolean;
  pace: Pace;
  /** Planned working sets of the exercise (#304); the extra-set advice stops one above it. Missing = `DEFAULT_SETS`. */
  targetSets?: number;
}

export interface RepRange {
  repMin: number;
  repMax: number;
}

export interface ProgressionSettings extends ProgressionRange {
  /** The "Spróbuj" chip is shown only when the user switched suggestions on in the menu; off by default (#138). */
  enabled: boolean;
  /** Rep ranges the user set for single exercises (#137), by exercise id; the rest use the default of their kind. */
  ranges: Record<string, RepRange>;
  /** One range for every exercise without its own (#432, ADR 072); null = the default of each exercise. */
  commonRange: RepRange | null;
  /** The user's usual number of working sets (#304), 1–`MAX_SETS_SETTING`. */
  defaultSets: number;
  /** Set counts the user set for single exercises (#304), by exercise id; the rest use `defaultSets`. */
  sets: Record<string, number>;
  /** Exercises without suggestions, by id (ADR 114). */
  muted: string[];
  /** Suggestions for bodyweight exercises count the logged body weight (ADR 039); on by default. */
  useBodyWeight: boolean;
}

export interface SuggestedSet {
  weight: string;
  reps: number;
}

export interface LoggedSet {
  setNumber: number;
  weight: string;
  repetitions: number;
  /** A timed set (ADR 128): the assistant leaves it out. */
  durationSeconds?: number | null;
  warmUp?: boolean | null;
  /** Repetitions left in reserve (ADR 157), 4 = four or more; missing = not said. */
  repsInReserve?: number | null;
}

export const DEFAULT_SETS = 3;
export const MAX_SETS_SETTING = 10;
export const DEFAULT_PROGRESSION: ProgressionSettings = { enabled: false, repMin: 8, repMax: 12, extraSets: true, addWeight: true, addReps: true, lighter: true, pace: "sure", ranges: {}, commonRange: null, defaultSets: DEFAULT_SETS, sets: {}, muted: [], useBodyWeight: true };
export const MAX_REPS_SETTING = 50;
/** Device-level key (localStorage in the PWA, expo-sqlite/kv-store in the app), like the theme. */
export const PROGRESSION_STORAGE_KEY = "progression";

const formatWeight = (kg: number) => String(Number(kg.toFixed(2)));

export function isValidProgressionSettings(s: Pick<ProgressionRange, "repMin" | "repMax" | "extraSets">): boolean {
  return (
    Number.isInteger(s.repMin) &&
    Number.isInteger(s.repMax) &&
    s.repMin >= 1 &&
    s.repMax >= s.repMin &&
    s.repMax <= MAX_REPS_SETTING &&
    typeof s.extraSets === "boolean"
  );
}

export const isValidRepRange = (r: RepRange): boolean =>
  Number.isInteger(r.repMin) && Number.isInteger(r.repMax) && r.repMin >= 1 && r.repMax >= r.repMin && r.repMax <= MAX_REPS_SETTING;

/** Choices of "Zakres powtórzeń" in "Zasady podpowiedzi" (#432); null = "Auto". */
export const COMMON_RANGES: Array<RepRange | null> = [null, { repMin: 4, repMax: 6 }, { repMin: 6, repMax: 8 }, { repMin: 8, repMax: 12 }, { repMin: 12, repMax: 15 }];
export const rangeLabel = (r: RepRange | null): string => (r ? `${r.repMin}-${r.repMax}` : "Auto");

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
    const muted = Array.isArray(parsed.muted) ? parsed.muted.filter((id) => typeof id === "string") : [];
    const pace: Pace = parsed.pace === "often" ? "often" : "sure";
    const rest = { enabled, extraSets, addWeight: parsed.addWeight !== false, addReps: parsed.addReps !== false, lighter: parsed.lighter !== false, pace, ranges, commonRange, defaultSets, sets, muted, useBodyWeight };
    if (!isValidProgressionSettings({ ...parsed, extraSets })) return { ...DEFAULT_PROGRESSION, ...rest };
    return { ...parsed, ...rest };
  } catch {
    return DEFAULT_PROGRESSION;
  }
}

/** Whether this exercise gets suggestions: they are on and not switched off for it. */
export const suggestsFor = (exerciseId: string, settings: Pick<ProgressionSettings, "enabled" | "muted">): boolean => settings.enabled && !settings.muted.includes(exerciseId);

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

/** The ranges a habit can point at (ADR 114). */
const HABIT_RANGES: RepRange[] = [{ repMin: 4, repMax: 6 }, COMPOUND_RANGE, ISOLATION_RANGE, { repMin: 12, repMax: 15 }, { repMin: 15, repMax: 20 }];

/** The range of someone who usually does `reps`, when that is clearly outside the default one; fewer than 4 reps are tests of strength, not a range. */
function habitRange(reps: number | null | undefined, fallback: RepRange): RepRange {
  if (!reps || reps < HABIT_RANGES[0]!.repMin || (reps >= fallback.repMin - 1 && reps <= fallback.repMax + 1)) return fallback;
  const off = (r: RepRange) => Math.abs((r.repMin + r.repMax) / 2 - reps);
  return HABIT_RANGES.reduce((best, r) => (off(r) < off(best) ? r : best));
}

/**
 * The range the assistant uses for one exercise: the user's own, else their common one (ADR 072), else the default by equipment,
 * then by kind (stored, else derived), moved to what the user really does (`usualReps`, ADR 114).
 */
export function exerciseRepRange(
  exercise: { id: string; muscleGroups: readonly string[]; compound?: boolean | null; equipment?: string | null },
  { ranges, commonRange }: Pick<ProgressionSettings, "ranges" | "commonRange">,
  usualReps?: number | null,
): RepRange & { compound: boolean; custom: boolean } {
  const compound = exercise.compound ?? isCompound(exercise.muscleGroups);
  const equipment = exercise.equipment ?? "";
  const heavy = HEAVY_EQUIPMENT.has(equipment) || (!LIGHT_EQUIPMENT.has(equipment) && compound);
  const own = ranges[exercise.id];
  return { ...(own ?? commonRange ?? habitRange(usualReps, heavy ? COMPOUND_RANGE : ISOLATION_RANGE)), compound, custom: own !== undefined };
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
/** The first workout after a break longer than `MAX_BREAK_DAYS` starts about this much lighter. */
const AFTER_BREAK = 0.9;
/** A session counts as clearly weaker only beyond normal day-to-day swings: over 10% of the reps, or 5% of the estimated 1RM. */
const CLEAR_REPS_DROP = 0.1;
const CLEAR_STRENGTH_DROP = 0.95;
/** Above this many reps the 1RM formulas are too rough to set a goal from. */
const ESTIMATE_MAX_REPS = 10;
/** A set lighter than this part of the session's heaviest one is a warm-up in the weekly count. */
const WARM_UP = 0.6;
/** After this many days without any workout strength may have dropped: hold the level (#294). */
export const MAX_REST_DAYS = 10;
/** This many sets at the top of the range earn more weight after one session (ADR 134); fewer when fewer are planned. */
const FULL_SETS = 3;
/** Level sessions in a row after which a heavier weight for fewer reps is tried, when the bottom of the range is still within reach. */
const PLATEAU_SESSIONS = 4;
/** Earlier sessions kept for the advice, and the wider window the weight step is read from. */
const KEPT_SESSIONS = 4;
const STEP_SESSIONS = 12;
const HABIT_SESSIONS = 6;
const MAX_FREE_STEP = 2.6;
/** Total reps may differ this much between level sessions: day-to-day noise, not progress. */
const REPS_NOISE = 1;
/** This many repetitions left in every rated set make one session enough (ADR 158); `USUAL_RESERVE` is filled in for the user, so it says nothing. */
const EASY_RESERVE = 3;
const DAY_MS = 86_400_000;

export interface ExerciseHistory {
  /** Sets of up to `KEPT_SESSIONS` previous sessions, newest first. */
  sessions: LoggedSet[][];
  /** Sets of the least trained primary muscle in the 7 days up to the last session (secondary = half); null when unknown. */
  weeklySets: number | null;
  daysSinceLast: number;
  /** Days since the last workout of any kind before the current one. */
  daysSinceLastWorkout: number;
  /** The step between the weights used on this setup (`usedStep`); null or missing = the one from the settings. */
  step?: number | null;
  /** Median reps of the heaviest sets in the last sessions; missing below `HABIT_SESSIONS` sessions. */
  usualReps?: number;
  /** The strength shown in other gyms since the last session here; missing when there is none or its ratio is not sure. */
  elsewhere?: Elsewhere;
}

/** `weight` and `sets` (working sets) are what to do in this workout; `reps` only comes with a new weight. `back` = the better session before a weak one, `less` = a new weight that did not go twice, or the first workout after a long break. */
export type ProgressionAdvice =
  | { kind: "weight"; weight: string; reps: number; sets: number; why?: "level" }
  | { kind: "reps"; weight: string; sets: number }
  | { kind: "set"; weight: string; sets: number }
  | { kind: "back"; weight: string; sets: number; goal: LoggedSet[] }
  | { kind: "less"; weight: string; reps: number; sets: number; why: "stuck" | "break" };

interface HistoryWorkout {
  id: string;
  workoutDate: string;
  gymId?: string | null;
  items: Array<{
    exerciseId: string;
    gymMachineId?: string | null;
    /** Read only by `setupOf` (#304). */
    usualRatio?: boolean;
    exercise: { muscleGroups: readonly string[]; primaryMuscleGroups?: readonly string[] | null; equipment?: string | null };
    sets: LoggedSet[];
  }>;
}

/**
 * The step the gear itself has: the smallest gap between the weights used, when it repeats (7, 8, 9 kg dumbbells; a stack with 20, 25, 30).
 * Only the heaviest weight of each session is read, because warm-ups go in big jumps, and one odd weight does not make a step. Null = not known.
 */
export function usedStep(weights: number[]): number | null {
  const sorted = [...new Set(weights.filter((w) => w > 0))].sort((a, b) => a - b);
  const gaps = sorted.slice(1).map((w, i) => w - sorted[i]!);
  const smallest = Math.min(...gaps);
  return gaps.filter((g) => g - smallest < 0.03).length >= 2 && smallest >= 0.5 ? Number(smallest.toFixed(2)) : null;
}

/** What the assistant needs to know about each exercise done before `current`; with both setup callbacks only sessions on the current machine setup count (#304). */
export function exerciseHistory(
  workouts: HistoryWorkout[],
  current: { id: string; workoutDate: string },
  setupOf?: (workout: HistoryWorkout, item: HistoryWorkout["items"][number]) => SetupKey,
  currentSetupOf?: (exerciseId: string) => SetupKey,
  elsewhereOf?: (exerciseId: string) => Elsewhere | null,
): Map<string, ExerciseHistory> {
  const now = Date.parse(current.workoutDate);
  const past = workouts
    .filter((w) => w.id !== current.id && Date.parse(w.workoutDate) <= now)
    .sort((a, b) => Date.parse(b.workoutDate) - Date.parse(a.workoutDate));

  const weeklySets = (muscle: string, until: number) =>
    past
      .filter((w) => Date.parse(w.workoutDate) <= until && Date.parse(w.workoutDate) > until - 7 * DAY_MS)
      .flatMap((w) => w.items)
      .reduce((total, i) => {
        const sets = workSets(i.sets);
        const count = sets.filter((s) => Number(s.weight) >= WARM_UP * topWeight(sets)).length;
        if (primaryMuscles(i.exercise).includes(muscle)) return total + count;
        return i.exercise.muscleGroups.includes(muscle) ? total + count / 2 : total;
      }, 0);

  const result = new Map<string, ExerciseHistory>();
  const used = new Map<string, { sessions: number; weights: number[]; reps: number[]; stack: boolean }>();
  const daysSinceLastWorkout = past.length > 0 ? Math.floor((now - Date.parse(past[0]!.workoutDate)) / DAY_MS) : 0;
  for (const w of past) {
    for (const item of w.items) {
      const counted = repSets(item.sets);
      if (counted.length === 0) continue;
      if (setupOf && currentSetupOf && setupOf(w, item) !== currentSetupOf(item.exerciseId)) continue;
      const sets = counted
        .sort((a, b) => a.setNumber - b.setNumber)
        .map(({ weight, repetitions, repsInReserve }, i) => ({ setNumber: i + 1, weight, repetitions, ...(repsInReserve != null && { repsInReserve }) }));
      const u = used.get(item.exerciseId) ?? { sessions: 0, weights: [], reps: [], stack: LIGHT_EQUIPMENT.has(item.exercise.equipment ?? "") };
      if (u.sessions < STEP_SESSIONS) used.set(item.exerciseId, { ...u, sessions: u.sessions + 1, weights: [...u.weights, topWeight(sets)], reps: [...u.reps, ...workingSets(sets).map((s) => s.repetitions)] });
      const known = result.get(item.exerciseId);
      if (known) {
        if (known.sessions.length < KEPT_SESSIONS) known.sessions.push(sets);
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
  for (const [id, h] of result) {
    const elsewhere = elsewhereOf?.(id);
    if (elsewhere) h.elsewhere = elsewhere;
  }
  for (const [id, u] of used) {
    if (u.sessions >= HABIT_SESSIONS) result.get(id)!.usualReps = u.reps.sort((a, b) => a - b)[Math.floor(u.reps.length / 2)]!;
    const step = usedStep(u.weights);
    // Barbells and dumbbells may simply have been raised in big jumps, so a big step is believed only on a stack.
    if (step !== null && (u.stack || step < MAX_FREE_STEP)) result.get(id)!.step = step;
  }
  return result;
}

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
const topWeight = (sets: LoggedSet[]) => Math.max(...sets.map((s) => Number(s.weight)));

/** The sets that decide: those with the heaviest weight of the session, so a warm-up never counts (ADR 134). */
function workingSets(sets: LoggedSet[]): LoggedSet[] {
  const top = topWeight(sets);
  return sets.filter((s) => Number(s.weight) === top);
}

/** Reps within reach with `to` kg after `reps` with `from` kg (Epley). */
const repsAfter = (from: number, reps: number, to: number) => 30 * ((from * (1 + reps / 30)) / to - 1);

/** The goal at a new weight: what the last result gives, less one rep for safety, inside the range; the bottom of the range when the estimate is too rough. */
const repGoal = (from: number, reps: number, to: number, { repMin, repMax }: RepRange) =>
  reps > ESTIMATE_MAX_REPS ? repMin : Math.min(repMax, Math.max(repMin, Math.floor(repsAfter(from, reps, to) + 1e-9) - 1));

/**
 * What to do differently in this workout, or null: keep the level (ADR 114). Without a clear answer it says nothing.
 * Each kind has a switch in the settings; the first match that is switched on wins.
 * 0. no data: nothing; more than `MAX_BREAK_DAYS` without any workout: start lighter; the same break from this exercise only, or
 *    `MAX_REST_DAYS` without any workout: nothing;
 * 1. less: a raised weight stayed below the range in two sessions, without improving; back to the weight that went before;
 * 2. back: a session clearly worse than both before it; the goal is the lower of those two;
 * 3. weight, when the step leaves the bottom of the range within reach (Epley): `FULL_SETS` working sets at `repMax` once, fewer sets twice
 *    running, or above it once, or `PLATEAU_SESSIONS` level sessions with a rep to spare;
 * 4. one set: three level sessions, few weekly sets for the muscle and at most `targetSets` working sets;
 * 5. one rep: two level sessions.
 * The pace "often" also takes one session as enough: `repMax` once in sets that did not fade and with a rep to spare (3), such sets below
 * `repMax` (5; 10, 10, 10 leaves more in reserve than 10, 9, 7), a session worse than the one before it (2).
 * What the user said about the reserve (ADR 158) decides sooner: with `EASY_RESERVE` or more left, `repMax` once in any number of sets (3) or one
 * session below it (5) is enough; a set with none left waits for the second session at `repMax` and never raises the weight from a plateau.
 * `bodyKg` (bodyweight exercises with a logged body weight, ADR 039): the 1RM check counts body weight + added load, so
 * a first added load can be advised from 0 kg and a light person gets it later than a heavy one.
 * `step` is the user's setting; the step seen in the history wins.
 */
export function progressionAdvice(history: ExerciseHistory | undefined, settings: ProgressionRange, step: number, bodyKg: number | null = null): ProgressionAdvice | null {
  if (!history || history.sessions.length === 0) return null;
  const jump = history.step ?? step;
  if (history.daysSinceLastWorkout > MAX_BREAK_DAYS) {
    if (!settings.lighter) return null;
    const working = workingSets(history.sessions[0]!);
    const top = topWeight(working);
    const steps = Math.max(1, Math.ceil((top * (1 - AFTER_BREAK)) / jump - 1e-9));
    const lighter = top - steps * jump;
    return lighter > 0 ? { kind: "less", weight: formatWeight(lighter), reps: Math.min(...working.map((s) => s.repetitions)), sets: working.length, why: "break" } : null;
  }
  // Sessions in other gyms never set a weight here (ADR 035), but clearly weaker ones stop the advice and good ones mean there was no break.
  const away = history.elsewhere;
  if (away && away.change < -away.margin) return null;
  const daysSinceLast = away ? Math.min(away.days, history.daysSinceLast) : history.daysSinceLast;
  if (daysSinceLast > MAX_BREAK_DAYS || history.daysSinceLastWorkout >= MAX_REST_DAYS) return null;
  const sessions = withoutMistakes(history.sessions).map((sets) => {
    const working = workingSets(sets);
    const reps = working.map((s) => s.repetitions);
    const top = topWeight(sets);
    const even = working.length > 1 && working.every((s) => Number(s.weight) === top && s.repetitions >= reps[0]!);
    const left = working.flatMap((s) => (s.repsInReserve != null ? [s.repsInReserve] : []));
    const reserve = left.length > 0 ? Math.min(...left) : null;
    return { top, working, reps, reserve, count: working.length, minReps: Math.min(...reps), totalReps: sum(reps), even };
  });
  const [last, previous, older] = sessions as [(typeof sessions)[number], ...typeof sessions];
  const { repMin, repMax } = settings;
  const often = settings.pace === "often";
  const body = bodyKg ?? 0;
  /** Reps of `a` above `b` over the sets both have: a workout cut short is not a worse one. */
  const moreReps = (a: typeof last, b: typeof last) => sum(a.reps.slice(0, b.count)) - sum(b.reps.slice(0, a.count));
  const best = (s: typeof last) => Math.max(...s.reps.map((r) => (s.top + body) * (1 + r / 30)));
  const inRange = (s: typeof last) => s.totalReps / s.count >= repMin;

  if (settings.lighter && previous && older && last.top === previous.top && last.top > older.top && older.top > 0 && !inRange(last) && !inRange(previous) && inRange(older) && moreReps(last, previous) <= REPS_NOISE) {
    return { kind: "less", weight: formatWeight(older.top), reps: Math.min(repMax, Math.max(repMin, older.minReps)), sets: last.count, why: "stuck" };
  }
  const worse = previous && (last.top < previous.top || (last.top === previous.top && moreReps(last, previous) < -REPS_NOISE));
  if (worse) {
    if (!settings.lighter || !inRange(previous)) return null;
    const goal = often ? previous : older?.top === previous.top && inRange(older) ? (moreReps(older, previous) < 0 ? older : previous) : null;
    if (!goal) return null;
    const clear = last.top === goal.top ? moreReps(goal, last) > Math.max(REPS_NOISE, CLEAR_REPS_DROP * goal.totalReps) : best(last) < CLEAR_STRENGTH_DROP * best(goal);
    if (!clear) return null;
    return { kind: "back", weight: formatWeight(goal.top), sets: goal.count, goal: goal.working };
  }

  const level = (a: typeof last, b: typeof last | undefined) =>
    b !== undefined && a.top === b.top && a.count <= b.count && Math.abs(moreReps(a, b)) <= REPS_NOISE;
  const levelRun = sessions.findIndex((s, i) => !level(s, sessions[i + 1])) + 1;

  const next = last.top + jump;
  const reach = repsAfter(last.top + body, last.minReps, next + body);
  const fits = (last.top > 0 || bodyKg !== null) && reach >= repMin - 1e-9;
  const topTwice = previous?.top === last.top && previous.minReps >= repMax && last.minReps >= repMax;
  const spare = reach >= repMin + 1;
  const fullSession = last.minReps >= repMax && last.count >= Math.min(FULL_SETS, settings.targetSets ?? DEFAULT_SETS);
  const easy = last.reserve !== null && last.reserve >= EASY_RESERVE;
  const spent = last.reserve === 0;
  const once = !spent && (fullSession || (often && last.even && last.minReps >= repMax && spare));
  const earned = topTwice || last.minReps > repMax || once || (easy && last.minReps >= repMax);
  if (settings.addWeight && fits && (earned || (levelRun >= PLATEAU_SESSIONS && spare && !spent))) {
    return { kind: "weight", weight: formatWeight(next), reps: repGoal(last.top + body, last.minReps, next + body, settings), sets: last.count, ...(!earned && { why: "level" as const }) };
  }

  const weight = formatWeight(last.top);
  if (settings.extraSets && levelRun >= 3 && history.weeklySets !== null && history.weeklySets < WEEKLY_SETS_TARGET && last.count <= (settings.targetSets ?? DEFAULT_SETS)) {
    return { kind: "set", weight, sets: last.count + 1 };
  }
  if (!settings.addReps) return null;
  // At the top the next session decides about the weight, so no rep above it.
  const early = (easy || (often && last.even && !spent)) && !(settings.addWeight && fits && last.minReps >= repMax);
  return level(last, previous) || early ? { kind: "reps", weight, sets: last.count } : null;
}

type DoneWorkouts = Array<Pick<HistoryWorkout, "id" | "workoutDate"> & { items: Array<{ exerciseId: string; sets: Array<{ setNumber?: number; weight: string | number; repetitions: number; durationSeconds?: number | null; warmUp?: boolean | null }> }> }>;

/** The usual reps of every exercise, for `exerciseRepRange` outside a workout. */
export const usualRepsById = (workouts: DoneWorkouts): Map<string, number | undefined> =>
  new Map([...exerciseHistory(
    workouts.map((w) => ({ ...w, items: w.items.map((i) => ({ ...i, exercise: { muscleGroups: [] }, sets: i.sets.map((s, n) => ({ setNumber: s.setNumber ?? n + 1, weight: String(s.weight), repetitions: s.repetitions, durationSeconds: s.durationSeconds })) })) })),
    { id: "", workoutDate: new Date().toISOString() },
  )].map(([id, h]) => [id, h.usualReps]));

/** The same for one exercise. */
export const usualReps = (workouts: DoneWorkouts, exerciseId: string): number | undefined =>
  usualRepsById(workouts.map((w) => ({ ...w, items: w.items.filter((i) => i.exerciseId === exerciseId) }))).get(exerciseId);

/** The first set of a session that is not a warm-up. */
export const firstWorkingSet = (sets: LoggedSet[]): number => sets.findIndex((s) => s === workingSets(sets)[0]) + 1;

/** Values for set `setNumber` under the advice; null when they stay as last time, also for a warm-up. */
export function suggestedSet(advice: ProgressionAdvice, last: LoggedSet[], setNumber: number, settings: ProgressionRange): SuggestedSet | null {
  if (advice.kind === "set" || setNumber < firstWorkingSet(last)) return null;
  if (advice.kind === "weight" || advice.kind === "less") return { weight: advice.weight, reps: advice.reps };
  if (advice.kind === "back") {
    const same = advice.goal.find((s) => s.setNumber === setNumber) ?? advice.goal[advice.goal.length - 1]!;
    return { weight: formatWeight(Number(same.weight)), reps: same.repetitions };
  }
  const working = workingSets(last);
  const base = working.find((s) => s.setNumber === setNumber) ?? working[working.length - 1]!;
  const allAtTop = Number(advice.weight) <= 0 || working.every((s) => s.repetitions >= settings.repMax);
  const reps = allAtTop ? base.repetitions + 1 : Math.max(base.repetitions, Math.min(base.repetitions + 1, settings.repMax));
  return { weight: formatWeight(Number(base.weight)), reps };
}

export type ProgressionSettingKey = "commonRange" | "enabled" | "defaultSets" | "extraSets" | "addWeight" | "addReps" | "lighter" | "pace" | "useBodyWeight";

/** One short line under each suggestion setting (#467, both clients): what it does, not how it is computed. */
export function progressionSettingDescription(key: ProgressionSettingKey, settings: Pick<ProgressionSettings, "commonRange" | "pace">): string {
  switch (key) {
    case "enabled":
      return "Kiedy dołożyć i ile";
    case "useBodyWeight":
      return "Na przykład przy podciąganiu";
    case "defaultSets":
      return "Zmienisz to też przy ćwiczeniu";
    case "extraSets":
      return "Gdy wynik stoi w miejscu";
    case "addWeight":
      return "Po 3 seriach z maksimum powtórzeń, bez rozgrzewki";
    case "addReps":
      return "Gdy wynik się powtarza";
    case "lighter":
      return "Po słabszym treningu albo długiej przerwie";
    case "pace":
      return settings.pace === "sure" ? "Ciężar po 3 pełnych seriach, reszta po dwóch treningach" : "Czasem już po jednym dobrym treningu";
    case "commonRange":
      return settings.commonRange ? "Jeden dla wszystkich ćwiczeń bez własnego zakresu" : "Dobrany do sprzętu, zwykle 6-8 albo 8-12";
  }
}
