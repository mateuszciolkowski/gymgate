// Identical in the PWA (frontend/src/utils/planTime.ts); fixture shared/parity/planTime.json.
import { exerciseTargetSets, isCompound, type ProgressionSettings } from "./progression";
import { supersetPairs } from "./superset";

/** Roughly how long an exercise and a day of a plan take (ADR 126). Sources: docs/research/plan-building.md. */
export interface TimedExercise {
  id: string;
  muscleGroups: readonly string[];
  compound?: boolean | null;
  /** Measured in time (ADR 128). */
  timed?: boolean | null;
}

export interface TimedItem {
  exercise: TimedExercise;
  supersetGroup?: string | null;
}

interface TimedWorkout {
  status: string;
  workoutDate: string;
  durationSeconds?: number | null;
  items: readonly (TimedItem & { sets: readonly unknown[] })[];
}

type Targets = Pick<ProgressionSettings, "defaultSets" | "sets">;

/** One set with the rest after it. */
const COMPOUND_SET_SECONDS = 180;
const ISOLATION_SET_SECONDS = 120;
/** 45 seconds of work and a minute of rest. */
const TIMED_SET_SECONDS = 105;
/** A set of a superset with no rest after it. */
const NO_REST_SET_SECONDS = 45;
/** Workouts the pace is read from, and how many it needs. */
const PACE_WORKOUTS = 20;
const PACE_MIN_WORKOUTS = 3;

const setSeconds = (e: TimedExercise): number => (e.timed ? TIMED_SET_SECONDS : (e.compound ?? isCompound(e.muscleGroups)) ? COMPOUND_SET_SECONDS : ISOLATION_SET_SECONDS);

/** Seconds of the items at the general times; a round of a superset has one rest, the longer one. */
function generalSeconds(items: readonly TimedItem[], sets: readonly number[]): number {
  const each = items.map((i) => setSeconds(i.exercise));
  const alone = each.reduce((sum, s, i) => sum + s * sets[i]!, 0);
  const saved = supersetPairs(items.map((i) => i.supersetGroup)).reduce(
    (sum, [a, b]) => sum + Math.min(sets[a]!, sets[b]!) * (Math.min(each[a]!, each[b]!) - NO_REST_SET_SECONDS),
    0,
  );
  return alone - saved;
}

/** Seconds of one exercise with the user's planned sets, at the general times. */
export const exerciseSeconds = (exercise: TimedExercise, targets: Targets): number => setSeconds(exercise) * exerciseTargetSets(exercise.id, targets).sets;

/**
 * The user's time compared with the general one: the median of their last workouts; 1 until there are three.
 * `byId`: the catalogue, for workouts whose exercises come without the stored kind (PWA).
 */
export function userPace(workouts: readonly TimedWorkout[], byId?: ReadonlyMap<string, TimedExercise>): number {
  const paces = workouts
    .filter((w) => w.status === "COMPLETED" && (w.durationSeconds ?? 0) > 0)
    .sort((a, b) => b.workoutDate.localeCompare(a.workoutDate))
    .slice(0, PACE_WORKOUTS)
    .map((w) => ({ seconds: w.durationSeconds!, items: w.items.map((i) => ({ ...i, exercise: byId?.get(i.exercise.id) ?? i.exercise })), sets: w.items.map((i) => i.sets.length) }))
    // A workout with a few sets, or one left open for hours, says nothing about the pace.
    .filter((w) => {
      const sets = w.sets.reduce((a, b) => a + b, 0);
      return sets >= 5 && w.seconds / sets >= 45 && w.seconds / sets <= 480;
    })
    .map((w) => w.seconds / generalSeconds(w.items, w.sets))
    .sort((a, b) => a - b);
  return paces.length < PACE_MIN_WORKOUTS ? 1 : paces[Math.floor(paces.length / 2)]!;
}

/** Seconds of a plan's day, to 5 minutes: more would pretend to know better than it does. 0 = no exercises, show nothing. */
export function daySeconds(items: readonly TimedItem[], targets: Targets, pace: number): number {
  if (items.length === 0) return 0;
  const seconds = generalSeconds(items, items.map((i) => exerciseTargetSets(i.exercise.id, targets).sets)) * pace;
  return Math.max(1, Math.round(seconds / 300)) * 300;
}
