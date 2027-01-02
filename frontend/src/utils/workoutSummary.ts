import { formatNumber } from "./numberFormat";
import { isPlanItemAdded } from "./planChecklist";
import { plural } from "./plural";
import { liftedKg } from "./liftedKg";
import { effectiveSetup, homeGymId, isMachineExercise, machineRatios, ratioSessions, SAMPLE_NOISE, setupKey, sureFactor, type RatioResult } from "./machineRatio";
import { estimate1RM } from "./strengthMetrics";
import { beatsTime, longestSet, mainSets, repSets, timeText, timedSets, timeResult, workSets } from "./timedSets";
import { formatRest } from "./restTimer";
import { shownSet, type ShownSet } from "./sessionTimeline";
import { weightText } from "./weightUnit";
import { muscleLoad, type MuscleLoad } from "./muscleLoad";

interface SummarySet {
  weight: string;
  repetitions: number;
  durationSeconds?: number | null;
  warmUp?: boolean | null;
}
interface SummaryItem {
  exerciseId: string;
  orderInWorkout: number;
  exercise: { name: string; muscleGroups: string[]; primaryMuscleGroups?: string[] | null };
  sets: SummarySet[];
}

export interface ExerciseSummary {
  exerciseId: string;
  name: string;
  sets: number;
  reps: number;
  /** Every working set: "80 kg × 8, 8 · 85 kg × 6" (ADR 160). */
  line: string;
  /** Best set = highest weight, ties by reps; null when the exercise has no sets. */
  bestWeight: number | null;
  bestReps: number | null;
  /** The longest set of a timed exercise (ADR 128), with its weight in `bestWeight`. */
  bestSeconds?: number;
}

export interface WorkoutSummary {
  durationSeconds: number;
  exercises: ExerciseSummary[];
  /** Sets per muscle for the body map (#147). */
  muscles: MuscleLoad;
  totals: { exercises: number; sets: number; reps: number };
  /** Weight × reps of the whole workout (ADR 119). */
  lifted: number;
  /** Set by the screen for a workout from a plan. */
  plan?: PlanResult | null;
  /** Records per exercise id, set by the screen from history (summaryRecords). */
  comparisons?: Record<string, ExerciseComparison>;
}

/** "80 kg × 8, 8 · 85 kg × 6", "10, 9 powt.", "1:00, 0:45": every set, the weight said once (ADR 160). */
function setsLine(sets: readonly ShownSet[]): string {
  const runs: ShownSet[][] = [];
  for (const s of sets) {
    const last = runs.at(-1)?.[0];
    if (last && last.weight === s.weight && (last.seconds === undefined) === (s.seconds === undefined)) runs.at(-1)!.push(s);
    else runs.push([s]);
  }
  return runs
    .map((run) => {
      const { weight, seconds } = run[0]!;
      const values = run.map((s) => (s.seconds !== undefined ? formatRest(s.seconds) : s.reps)).join(", ");
      return weight > 0 ? `${weightText(weight, "kg")} × ${values}` : seconds !== undefined ? values : `${values} powt.`;
    })
    .join(" · ");
}

/** Summary shown after finishing a workout (shared parity fixture `workoutSummary.json`). */
export function computeWorkoutSummary(items: SummaryItem[], durationSeconds: number): WorkoutSummary {
  const ordered = [...items].sort((a, b) => a.orderInWorkout - b.orderInWorkout);
  const exercises: ExerciseSummary[] = ordered.map((item) => {
    let reps = 0;
    let bestWeight: number | null = null;
    let bestReps: number | null = null;
    const main = mainSets(item.sets);
    const work = workSets(item.sets);
    const line = setsLine(work.map(shownSet));
    const time = longestSet(main);
    if (time) return { exerciseId: item.exerciseId, name: item.exercise.name, sets: work.length, reps: 0, line, bestWeight: time.weight, bestReps: 0, bestSeconds: time.seconds };
    for (const s of main) {
      const weight = Number(s.weight) || 0;
      reps += s.repetitions;
      if (bestWeight === null || weight > bestWeight || (weight === bestWeight && s.repetitions > (bestReps ?? 0))) {
        bestWeight = weight;
        bestReps = s.repetitions;
      }
    }
    return { exerciseId: item.exerciseId, name: item.exercise.name, sets: work.length, reps, line, bestWeight, bestReps };
  });

  return {
    durationSeconds,
    exercises,
    muscles: muscleLoad(items),
    lifted: liftedKg(items),
    totals: {
      exercises: exercises.length,
      sets: exercises.reduce((n, e) => n + e.sets, 0),
      reps: exercises.reduce((n, e) => n + e.reps, 0),
    },
  };
}

/** Praise lines on top of the workout summary (#225); the order is part of the parity fixture `summaryCheer.json`. */
export const SUMMARY_CHEERS = [
  "Super robota!",
  "Mocny trening!",
  "Tak trzymaj!",
  "Świetny trening!",
  "Robota zrobiona!",
  "Forma rośnie!",
  "Brawo, to był dobry trening!",
  "Kolejny krok do celu!",
] as const;

export interface PlanResult {
  done: number;
  total: number;
}

/** Exercises of the plan with at least one set; an alternative counts for its exercise (#295). Null without a plan (#475). */
export function planResult(
  plan: { items: ReadonlyArray<{ exerciseId: string; alternativeExerciseIds?: readonly string[] | null }> } | null | undefined,
  items: ReadonlyArray<{ exerciseId: string; sets: readonly { warmUp?: boolean | null }[] }>,
): PlanResult | null {
  if (!plan || plan.items.length === 0) return null;
  const trained = new Set(items.filter((i) => workSets(i.sets).length > 0).map((i) => i.exerciseId));
  return { done: plan.items.filter((i) => isPlanItemAdded(i, trained)).length, total: plan.items.length };
}

/** "1 z 7 ćwiczeń z planu". */
export const planResultText = ({ done, total }: PlanResult): string => `${done} z ${total} ${total === 1 ? "ćwiczenia" : "ćwiczeń"} z planu`;

/**
 * Praise line for a finished workout, or null when it has no sets. Picked from the totals so it is stable across renders
 * and clients. Under half of the plan big praise would sound false, so it says what is true without blaming (#475).
 */
export function summaryCheer(totals: { sets: number; reps: number }, plan: PlanResult | null = null): string | null {
  if (totals.sets === 0) return null;
  if (plan && plan.done * 2 < plan.total) return "Krótszy trening też się liczy!";
  return SUMMARY_CHEERS[(totals.sets + totals.reps) % SUMMARY_CHEERS.length] ?? null;
}

export interface ExerciseComparison {
  /** A record by the rule of `workoutRecords`. */
  record: boolean;
}

interface HistoryItem {
  exerciseId: string;
  gymMachineId?: string | null;
  usualRatio?: boolean;
  /** Without it the exercise counts as one without machines. */
  exercise?: { equipment?: string | null };
  sets: SummarySet[];
}
interface HistoryWorkout {
  id: string;
  status: string;
  workoutDate: string;
  gymId?: string | null;
  items: HistoryItem[];
}

/** What places an exercise on a machine: the home gym and the gym of each machine of the user. */
export interface RecordPlace {
  home: string | null;
  machineGym: Record<string, string>;
}
export const recordPlace = (defaultGymId: string | null, workouts: Parameters<typeof homeGymId>[1], machines: ReadonlyArray<{ id: string; gymId: string }>): RecordPlace => ({
  home: homeGymId(defaultGymId, workouts),
  machineGym: Object.fromEntries(machines.map((m) => [m.id, m.gymId])),
});
const NO_PLACE: RecordPlace = { home: null, machineGym: {} };

/** The workout with these exercises only, or nothing: a record depends on its own exercise, and the rest costs time in a long history. */
function onlyExercises(w: HistoryWorkout, ids: ReadonlySet<string>): HistoryWorkout[] {
  const items = w.items.filter((i) => ids.has(i.exerciseId));
  return items.length > 0 ? [{ ...w, items }] : [];
}

/** Records of the workout just finished, for its summary (#203): the rule of `workoutRecords` (fixture `summaryRecords.json`). */
export function summaryRecords(
  exercises: ExerciseSummary[],
  workout: Omit<HistoryWorkout, "status">,
  workouts: readonly HistoryWorkout[],
  place: RecordPlace = NO_PLACE,
): Record<string, ExerciseComparison> {
  const ids = new Set(workout.items.map((i) => i.exerciseId));
  const others = workouts.filter((w) => w.id !== workout.id).flatMap((w) => onlyExercises(w, ids));
  const beaten = workoutRecords([...others, { ...workout, status: "COMPLETED" }], place).get(workout.id) ?? [];
  return Object.fromEntries(
    exercises
      .filter((e) => e.sets > 0 && e.bestWeight !== null)
      .map((e) => [e.exerciseId, { record: beaten.some((r) => r.exerciseId === e.exerciseId && (r.seconds !== undefined) === (e.bestSeconds !== undefined)) }]),
  );
}

export interface WorkoutRecord {
  exerciseId: string;
  weight: number;
  reps: number;
  /** The longest time of a timed exercise (ADR 128). */
  seconds?: number;
}

/** "62,5 kg × 3"; a bodyweight exercise shows the added load ("+10 kg × 8") or just the reps ("12 powt."); a timed set its time ("0:45", "30 kg · 0:45"). */
export function recordText(r: WorkoutRecord, bodyweight = false): string {
  if (r.seconds !== undefined) return `${bodyweight && r.weight > 0 ? "+" : ""}${timeText({ seconds: r.seconds, weight: r.weight })}`;
  if (r.weight <= 0) return `${r.reps} powt.`;
  return `${bodyweight ? "+" : ""}${formatNumber(r.weight)} kg × ${r.reps}`;
}

/** "Rekord: Wyciskanie", "3 rekordy: Wyciskanie, Wiosłowanie, Plank": the one line about records on the history list (#501, #576). */
export function recordsLine(records: readonly WorkoutRecord[], items: ReadonlyArray<{ exerciseId: string; exercise: { name: string } }>): string {
  const names = records.flatMap((r) => items.find((i) => i.exerciseId === r.exerciseId)?.exercise.name ?? []);
  const n = records.length;
  return `${n === 1 ? "Rekord" : `${n} ${plural(n, "rekord", "rekordy", "rekordów")}`}: ${names.join(", ")}`;
}

/** Earlier workouts on a machine before a result there can be a record, unless the exercise was first done on it (ADR 162). */
const SETTLED_WORKOUTS = 3;

/**
 * Records of each finished workout (ADR 093, #501): the exercises whose best set beat every earlier workout, with that
 * set, in workout order. Workouts without a record are left out. The kilograms of two machines are not the same, so an
 * exercise on machines beats the earlier results of the same machine, and none of another one that is clearly better
 * after conversion (ADR 162).
 */
export function workoutRecords(workouts: readonly HistoryWorkout[], place: RecordPlace = NO_PLACE): Map<string, WorkoutRecord[]> {
  type Best = { weight: number; reps: number; seconds?: number };
  /** One machine of an exercise: its best set, best estimated 1RM and earlier workouts. */
  type Past = { best: Best; level: number; workouts: number };
  const beats = (a: Best, b: Best) =>
    a.seconds !== undefined && b.seconds !== undefined ? beatsTime({ seconds: a.seconds, weight: a.weight }, { seconds: b.seconds, weight: b.weight }) : a.weight > b.weight || (a.weight === b.weight && a.reps > b.reps);
  const done = workouts.filter((w) => w.status === "COMPLETED").sort((a, b) => Date.parse(a.workoutDate) - Date.parse(b.workoutDate));

  // Counted only for an exercise done on 2+ machines, once.
  const ratioCache = new Map<string, RatioResult | null>();
  const ratiosOf = (exerciseId: string) => {
    if (!ratioCache.has(exerciseId)) {
      const sessions = ratioSessions(done, exerciseId, place.home, place.machineGym);
      ratioCache.set(exerciseId, new Set(sessions.map((s) => s.setup)).size < 2 ? null : machineRatios(sessions, sessions.at(-1)!.date));
    }
    return ratioCache.get(exerciseId)!;
  };
  const placeOf = (w: HistoryWorkout, item: HistoryItem, timed: boolean) => {
    const ratios = !timed && isMachineExercise(item.exercise?.equipment) ? ratiosOf(item.exerciseId) : null;
    return ratios ? effectiveSetup(setupKey(item, w.gymId, place.home, place.machineGym), item.usualRatio === true, ratios) : "all";
  };
  /** Another machine has a result clearly better than this one, by factors that are sure. */
  const betterElsewhere = (setup: string, level: number, past: Map<string, Past>, ratios: RatioResult | null) => {
    const here = ratios && sureFactor(setup, ratios);
    if (!here) return false;
    return [...past].some(([key, p]) => {
      const there = key === setup ? null : sureFactor(key, ratios);
      return !!there && p.level * there.factor > level * here.factor * (1 + Math.hypot(here.margin, there.margin, SAMPLE_NOISE));
    });
  };

  // Weights and times are two separate lists of bests, so one never beats the other (ADR 128).
  const history = { reps: new Map<string, Map<string, Past>>(), time: new Map<string, Map<string, Past>>() };
  const records = new Map<string, WorkoutRecord[]>();
  for (const w of done) {
    const beaten: WorkoutRecord[] = [];
    for (const kind of ["reps", "time"] as const) {
      const timed = kind === "time";
      const today = new Map<string, Map<string, Past>>();
      for (const item of w.items) {
        const sets = timed ? timedSets(item.sets) : repSets(item.sets);
        if (sets.length === 0) continue;
        const setups = today.get(item.exerciseId) ?? new Map<string, Past>();
        today.set(item.exerciseId, setups);
        const setup = placeOf(w, item, timed);
        for (const s of sets) {
          const set = timed ? { ...timeResult(s), reps: 0 } : { weight: Number(s.weight) || 0, reps: s.repetitions };
          const level = timed ? 0 : estimate1RM(set.weight, set.reps);
          const top = setups.get(setup);
          setups.set(setup, { best: !top || beats(set, top.best) ? set : top.best, level: Math.max(level, top?.level ?? 0), workouts: 1 });
        }
      }
      for (const [exerciseId, setups] of today) {
        const past = history[kind].get(exerciseId) ?? new Map<string, Past>();
        const first = past.keys().next().value;
        const won = [...setups].filter(([setup, t]) => {
          const before = past.get(setup);
          if (!before || !beats(t.best, before.best) || (setup !== first && before.workouts < SETTLED_WORKOUTS)) return false;
          return !betterElsewhere(setup, t.level, past, setup === "all" ? null : ratiosOf(exerciseId));
        });
        if (won.length > 0) beaten.push({ exerciseId, ...won[0]![1].best });
        for (const [setup, t] of setups) {
          const before = past.get(setup);
          past.set(setup, before ? { best: beats(t.best, before.best) ? t.best : before.best, level: Math.max(t.level, before.level), workouts: before.workouts + 1 } : t);
        }
        history[kind].set(exerciseId, past);
      }
    }
    const order = (r: WorkoutRecord) => w.items.findIndex((i) => i.exerciseId === r.exerciseId);
    if (beaten.length > 0) records.set(w.id, beaten.sort((a, b) => order(a) - order(b)));
  }
  return records;
}

/**
 * The place of the set that is a record in a workout still in progress, or -1 (#613): the exercise's best set so far, when
 * it is a record by the rule of `workoutRecords` (fixture `recordSet.json`). Only one set carries it.
 */
export function recordSetIndex(item: HistoryItem, workout: Pick<HistoryWorkout, "id" | "workoutDate" | "gymId">, workouts: readonly HistoryWorkout[], place: RecordPlace = NO_PLACE): number {
  const { sets } = item;
  if (sets.length === 0) return -1;
  const now = { ...workout, status: "COMPLETED", items: [item] };
  const exercise = new Set([item.exerciseId]);
  const earlier = workouts.filter((w) => w.id !== workout.id).flatMap((w) => onlyExercises(w, exercise));
  const record = workoutRecords([...earlier, now], place).get(workout.id)?.[0];
  if (!record) return -1;
  const { seconds } = record;
  if (seconds !== undefined) return sets.findIndex((s) => !s.warmUp && s.durationSeconds === seconds && (Number(s.weight) || 0) === record.weight);
  return sets.findIndex((s) => !s.warmUp && !s.durationSeconds && (Number(s.weight) || 0) === record.weight && s.repetitions === record.reps);
}
