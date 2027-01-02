import { computeWorkoutLastActivity, STALE_WORKOUT_MS } from "@/domain/workoutTimer";
import type { Workout } from "@/domain/types";
import { draftDefaults } from "@/domain/draftSet";
import type { PreviousSetData } from "@/domain/previousSets";
import { isTimedSet, repSets, timeResult, timeText, workSets } from "@/domain/timedSets";
import { weightText, type WeightUnit } from "@/domain/weightUnit";

/** Everything the Live Activity shows. Plain JSON: it is handed to the system and rendered by the widget extension. */
export interface ActivityProps {
  workoutId: string;
  name: string;
  /** "Plan 3/6" when the workout follows a plan. */
  plan: string | null;
  /** The set being done now in the current exercise (saved + 1): "seria 3". */
  setLabel: string | null;
  /** Epoch ms the system timer counts from (device clock: createdAt minus the stored server clock offset). */
  startedAt: number;
  /** Epoch ms of the last activity (device clock); the frozen time of an abandoned workout (P7). */
  lastActivityAt: number;
  exercise: string | null;
  /** Feedback after a save: "Seria 2: 62.5 kg × 8" (the last logged set of the current exercise). */
  logged: string | null;
  /** Label of the "add the proposed set" button, e.g. "62.5 kg × 8"; null hides it. */
  proposal: string | null;
  /** What a tap on that button means: the exercise, the set it shows and the number of sets it was offered after. */
  proposalTarget: string | null;
  /** Label of the "next plan exercise" button (exercise name, shortened); null hides it. */
  next: string | null;
  /** The exercise that button adds. */
  nextTarget: string | null;
  accent: string;
  /** Already abandoned when sent (app relaunched after 2 h): the system shows no activity that is stale at start, so the layout is told explicitly. */
  abandoned: boolean;
}

/** After this date the system flags the activity stale (also while the app is suspended): "Trening wstrzymany". */
export const staleDateOf = (p: ActivityProps): Date | undefined => (p.abandoned ? undefined : new Date(p.lastActivityAt + STALE_WORKOUT_MS));

/** The exercise the user touched last (item or set), ties go to the later one. */
export function currentItem(workout: Workout) {
  let best: { item: Workout["items"][number]; at: number } | null = null;
  for (const item of [...workout.items].sort((a, b) => a.orderInWorkout - b.orderInWorkout)) {
    const at = Math.max(new Date(item.updatedAt).getTime(), ...item.sets.map((s) => new Date(s.updatedAt).getTime()));
    if (!best || at >= best.at) best = { item, at };
  }
  return best?.item ?? null;
}

/** Keeps button labels on one line on the lock screen. */
const short = (s: string, max = 16) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

export interface SetProposal {
  itemId: string;
  weight: string;
  repetitions: number;
  /** Sets of the exercise when it was offered: a second tap on the same button, or one on an old card, adds nothing. */
  after: number;
}

export const setTarget = (p: SetProposal) => ["add-set", p.itemId, p.weight, p.repetitions, p.after].join("|");
export const nextTarget = (exerciseId: string) => `next-exercise|${exerciseId}`;

/** What the tapped button said, whatever the app has worked out since. */
export function readTarget(target: string): { set: SetProposal } | { nextExerciseId: string } | null {
  const [kind, id, weight, repetitions, after] = target.split("|");
  if (kind === "next-exercise" && id) return { nextExerciseId: id };
  if (kind === "add-set" && id && weight && Number(repetitions) >= 1) return { set: { itemId: id, weight, repetitions: Number(repetitions), after: Number(after) } };
  return null;
}

/** The set the app would pre-fill for the current exercise ("+ Dodaj serię" defaults, `draftDefaults`). */
export function proposedSet(
  workout: Workout | null,
  previousSets: (exerciseId: string) => PreviousSetData[] | undefined,
  stats: (exerciseId: string) => { lastWeight: string; lastReps: number } | undefined,
): SetProposal | null {
  if (!workout || workout.status !== "DRAFT") return null;
  const item = currentItem(workout);
  // A timed set (#591) is counted in the app: one tap here would save repetitions that never happened.
  if (!item || item.exercise.timed) return null;
  const sets = repSets(item.sets).sort((a, b) => a.setNumber - b.setNumber);
  const known = { sets, previousSets: previousSets(item.exerciseId), stats: stats(item.exerciseId) };
  // The first time ever there is nothing to repeat: "0 kg × 1" would save a set that never happened.
  if (!sets.length && !known.previousSets?.some((p) => p.setNumber === 1) && !known.stats) return null;
  const d = draftDefaults(known);
  const repetitions = Number.parseInt(d.reps, 10);
  return repetitions >= 1 ? { itemId: item.id, weight: d.weight, repetitions, after: item.sets.length } : null;
}

export interface Guide {
  proposal?: SetProposal | null;
  /** Name of the next plan exercise. */
  nextName?: string | null;
  nextExerciseId?: string | null;
  plan?: { done: number; total: number } | null;
  /** kg or lb on the machine of the current exercise (ADR 085). */
  unit?: WeightUnit;
}

export function workoutToActivity(
  workout: Workout | null,
  clockOffsetMs: number,
  accent: string,
  now: number = Date.now(),
  guide: Guide = {},
): ActivityProps | null {
  if (!workout || workout.status !== "DRAFT") return null;
  const item = currentItem(workout);
  const last = item?.sets.reduce<(typeof item.sets)[number] | null>((m, s) => (!m || s.setNumber >= m.setNumber ? s : m), null) ?? null;
  const lastActivityAt = computeWorkoutLastActivity(workout) - clockOffsetMs;
  return {
    workoutId: workout.id,
    name: workout.workoutName?.trim() || "Trening",
    plan: guide.plan && guide.plan.total > 0 ? `Plan ${guide.plan.done}/${guide.plan.total}` : null,
    setLabel: item ? `seria ${workSets(item.sets).length + 1}` : null,
    startedAt: new Date(workout.createdAt).getTime() - clockOffsetMs,
    lastActivityAt,
    abandoned: now - lastActivityAt > STALE_WORKOUT_MS,
    exercise: item?.exercise.name ?? null,
    logged: last ? `${last.warmUp ? "Rozgrzewka" : `Seria ${workSets(item!.sets).length}`}: ${isTimedSet(last) ? timeText(timeResult(last), guide.unit) : `${weightText(last.weight, guide.unit ?? "kg")} × ${last.repetitions}`}` : null,
    proposal: guide.proposal ? `${weightText(guide.proposal.weight, guide.unit ?? "kg")} × ${guide.proposal.repetitions}` : null,
    proposalTarget: guide.proposal ? setTarget(guide.proposal) : null,
    nextTarget: guide.nextExerciseId ? nextTarget(guide.nextExerciseId) : null,
    next: guide.nextName ? short(guide.nextName, 14) : null,
    accent,
  };
}

export interface ActivityApi {
  start(props: ActivityProps): void;
  update(props: ActivityProps): void;
  end(): void;
  /** True when a system activity of ours exists (survives an app kill). */
  exists(): boolean;
}

/** Last props sent, by the reconciler. */
export interface Reconciler {
  sent: ActivityProps | null;
}

/** Start / update / end decision (P1, P4, P8). Calls `api` at most once. */
export function reconcile(state: Reconciler, next: ActivityProps | null, api: ActivityApi): void {
  if (!next) {
    if (api.exists()) api.end();
    state.sent = null;
    return;
  }
  if (!api.exists() || (state.sent && state.sent.workoutId !== next.workoutId)) {
    if (api.exists()) api.end();
    api.start(next);
  } else if (!state.sent || JSON.stringify(state.sent) !== JSON.stringify(next)) {
    api.update(next);
  }
  state.sent = next;
}
