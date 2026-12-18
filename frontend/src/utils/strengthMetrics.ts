/** Estimated 1RM and per-session strength series. Same rules as mobile/src/domain/strengthMetrics.ts (parity fixture shared/parity/strengthMetrics.json). */
export type StrengthMetric = "weight" | "e1rm" | "volume";

export interface SessionPoint {
  workoutId: string;
  workoutDate: string;
  value: number;
}

interface MetricsWorkout {
  id: string;
  status: string;
  workoutDate: string;
  createdAt: string;
  items: Array<{ exerciseId: string; orderInWorkout?: number; sets: Array<{ weight: string | number; repetitions: number; setNumber?: number }> }>;
}

const round = (x: number, decimals: number) => Math.round(x * 10 ** decimals) / 10 ** decimals;
const time = (iso: string) => new Date(iso).getTime();

/** Epley estimated one-rep max, 1 decimal: weight x (1 + reps / 30); a single rep is the weight itself. */
export function estimate1RM(weight: number | string, reps: number): number {
  const w = Number(weight);
  return reps === 1 ? round(w, 1) : round(w * (1 + reps / 30), 1);
}

const completedOldestFirst = <W extends MetricsWorkout>(workouts: W[]): W[] =>
  workouts
    .filter((w) => w.status === "COMPLETED")
    .sort((a, b) => time(a.workoutDate) - time(b.workoutDate) || time(a.createdAt) - time(b.createdAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/**
 * One point per COMPLETED workout containing the exercise, oldest first (workoutDate, then createdAt, then id).
 * weight = heaviest set, e1rm = best estimated 1RM of its sets, volume = sum of weight x reps (2 decimals).
 * `bodyKgOn` (bodyweight exercises, ADR 039): e1rm counts the body weight of the workout's date + the added load, and a
 * session without a known body weight has no e1rm point.
 */
export function sessionSeries(workouts: MetricsWorkout[], exerciseId: string, metric: StrengthMetric, bodyKgOn?: BodyKgOn): SessionPoint[] {
  const points: SessionPoint[] = [];
  for (const w of completedOldestFirst(workouts)) {
    const sets = w.items.filter((i) => i.exerciseId === exerciseId).flatMap((i) => i.sets);
    if (sets.length === 0) continue;
    const body = metric === "e1rm" && bodyKgOn ? bodyKgOn(w.workoutDate) : 0;
    if (body === null) continue;
    const value =
      metric === "weight"
        ? Math.max(...sets.map((s) => Number(s.weight)))
        : metric === "e1rm"
          ? Math.max(...sets.map((s) => estimate1RM(Number(s.weight) + body, s.repetitions)))
          : round(sets.reduce((sum, s) => sum + Number(s.weight) * s.repetitions, 0), 2);
    points.push({ workoutId: w.id, workoutDate: w.workoutDate, value });
  }
  return points;
}

export interface LocalExerciseStats {
  maxWeight: number;
  maxWeightReps: number;
  lastWeight: number;
  lastReps: number;
  totalWorkouts: number;
}

/**
 * The stats tiles from the workouts on the device, so they agree with the chart and history offline and right after
 * a workout. Same rules as the backend's exercise stats and the app's domain/stats.ts exerciseStats: per session the
 * heaviest set (the first one in item and set order wins a tie, giving the reps), record = heaviest session (earliest
 * on a tie), last = newest session. Null when no completed workout has the exercise.
 */
export function localExerciseStats(workouts: MetricsWorkout[], exerciseId: string): LocalExerciseStats | null {
  let record: { weight: number; reps: number } | null = null;
  let last: { weight: number; reps: number } | null = null;
  let totalWorkouts = 0;
  for (const w of completedOldestFirst(workouts)) {
    const sets = [...w.items]
      .sort((a, b) => (a.orderInWorkout ?? 0) - (b.orderInWorkout ?? 0))
      .filter((i) => i.exerciseId === exerciseId)
      .flatMap((i) => [...i.sets].sort((a, b) => (a.setNumber ?? 0) - (b.setNumber ?? 0)));
    if (sets.length === 0) continue;
    const top = sets.reduce((best, s) => (Number(s.weight) > Number(best.weight) ? s : best));
    last = { weight: Number(top.weight), reps: top.repetitions };
    if (!record || last.weight > record.weight) record = last;
    totalWorkouts++;
  }
  if (!record || !last) return null;
  return { maxWeight: record.weight, maxWeightReps: record.reps, lastWeight: last.weight, lastReps: last.reps, totalWorkouts };
}

/** Best estimated 1RM across all completed workouts (0 when there are none). */
export const bestE1RM = (workouts: MetricsWorkout[], exerciseId: string, bodyKgOn?: BodyKgOn): number =>
  Math.max(0, ...sessionSeries(workouts, exerciseId, "e1rm", bodyKgOn).map((p) => p.value));

/** Body weight on a workout's date (ISO), null when unknown (ADR 039). */
export type BodyKgOn = (workoutDate: string) => number | null;

/**
 * Record set of a bodyweight exercise (ADR 039): the heaviest added load, more reps on a tie (0 kg = most reps), over
 * completed workouts; null without sets.
 */
export function bodyweightRecord(workouts: MetricsWorkout[], exerciseId: string): { weight: number; reps: number } | null {
  let best: { weight: number; reps: number } | null = null;
  for (const w of workouts) {
    if (w.status !== "COMPLETED") continue;
    for (const i of w.items) {
      if (i.exerciseId !== exerciseId) continue;
      for (const s of i.sets) {
        const weight = Number(s.weight);
        if (!best || weight > best.weight || (weight === best.weight && s.repetitions > best.reps)) best = { weight, reps: s.repetitions };
      }
    }
  }
  return best;
}

export interface ExerciseInsights {
  /** % change of the best e1RM so far against the best one 4 / 12 weeks ago; null when there was no session back then. */
  e1rmChange4w: number | null;
  e1rmChange12w: number | null;
  /** Sessions after the last one that beat every earlier session; null without sessions. */
  sessionsSinceRecord: number | null;
  /** Sessions per week over the last 28 days. */
  perWeek4w: number;
  /** Whole days since the last session; null without sessions. */
  daysSinceLast: number | null;
}

const DAY_MS = 86_400_000;

/** Trend tiles of the exercise stats screen, from sessionSeries(..., "e1rm") (oldest first). Parity fixture exerciseInsights.json. */
export function exerciseInsights(e1rm: SessionPoint[], now: Date): ExerciseInsights {
  const nowMs = now.getTime();
  const best = Math.max(0, ...e1rm.map((p) => p.value));
  const change = (weeks: number): number | null => {
    const cutoff = nowMs - weeks * 7 * DAY_MS;
    const before = e1rm.filter((p) => time(p.workoutDate) <= cutoff);
    const bestBefore = Math.max(0, ...before.map((p) => p.value));
    return bestBefore > 0 ? round((best / bestBefore - 1) * 100, 1) : null;
  };
  let record = -Infinity;
  let lastRecord = -1;
  e1rm.forEach((p, i) => {
    if (p.value > record) {
      record = p.value;
      lastRecord = i;
    }
  });
  const last = e1rm[e1rm.length - 1];
  const recent = e1rm.filter((p) => time(p.workoutDate) > nowMs - 28 * DAY_MS && time(p.workoutDate) <= nowMs).length;
  return {
    e1rmChange4w: change(4),
    e1rmChange12w: change(12),
    sessionsSinceRecord: last ? e1rm.length - 1 - lastRecord : null,
    perWeek4w: round(recent / 4, 1),
    daysSinceLast: last ? Math.max(0, Math.floor((nowMs - time(last.workoutDate)) / DAY_MS)) : null,
  };
}
