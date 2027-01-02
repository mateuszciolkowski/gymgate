/**
 * Ratio between gym machines (issue #304, spec "Ratio algorithm"). Same rules as frontend/src/utils/machineRatio.ts
 * (parity fixture shared/parity/machineRatio.json). A setup is a named machine ("m:<id>") or the standard machine
 * of a gym ("g:<gymId>", "g:none"); its factor converts a value on it to the reference setup.
 */
import { estimate1RM } from "./strengthMetrics";
import { repSets } from "./timedSets";

export const RATIO_WINDOW_DAYS = 21;
export const REFERENCE_RECENT_DAYS = 90;
export const OUTLIER_SHARE = 0.25;
export const SURE_SPREAD = 0.1;
export const SURE_SAMPLES = 3;
export const OWN_HISTORY_DAYS = 28;
export const JUMP_HEAVIER = 1.3;
export const JUMP_LIGHTER = 0.7;
export const ROUGH_RANGE = 0.1;
/** Normal swing of one sample: two sessions with a 1RM swing of about 4.2 % each (ADR 114). */
export const SAMPLE_NOISE = 0.06;
/** The same for a sample from sets with very different reps, and for a factor borrowed from another exercise. */
export const LOOSE_NOISE = 0.1;
export const PRIOR_NOISE = 0.08;
/** Best sets further apart than this in reps are compared through a rough formula. */
export const REPS_APART = 5;
/** With a wider margin than this no weight is named. */
export const MAX_MARGIN = 0.2;
export const MATCH_SHARE = 0.15;
/** Float slack for threshold checks: 1.1 / 1 - 1 is 0.10000000000000009, and an exact 10 % must still count. */
const EPS = 1e-9;

export type SetupKey = string;
export type RatioStatus = "reference" | "usual" | "sure" | "rough" | "unknown";
export interface SetupRatio {
  factor: number | null;
  status: RatioStatus;
  samples: number;
  sessions: number;
  /** How far off the factor may be, e.g. 0.07 = ±7 % (ADR 114); missing when nothing was measured. */
  margin?: number;
}
export interface RatioResult {
  reference: SetupKey | null;
  setups: Record<SetupKey, SetupRatio>;
  /** What "the same weights" on a setup means, where it is not the reference of today (ADR 166). */
  same?: Record<SetupKey, SetupKey>;
}
export interface RatioSession {
  workoutId: string;
  date: string;
  setup: SetupKey;
  usualRatio: boolean;
  value: number;
  /** Reps of the set behind `value`. */
  reps?: number;
}
export type MachineHint = { kind: "sure"; weight: number } | { kind: "rough"; min: number; max: number } | { kind: "unknown" };

interface WorkoutLike {
  id: string;
  status: string;
  workoutDate: string;
  gymId?: string | null;
  items: Array<{
    exerciseId: string;
    gymMachineId?: string | null;
    usualRatio?: boolean;
    orderInWorkout?: number;
    sets: Array<{ weight: string | number; repetitions: number; setNumber?: number; durationSeconds?: number | null; warmUp?: boolean | null }>;
  }>;
}

const DAY = 86_400_000;
const time = (iso: string) => new Date(iso).getTime();
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

const MACHINE_EQUIPMENT = ["MACHINE", "PLATE_LOADED", "CABLE"];
export const isMachineExercise = (equipment: string | null | undefined): boolean => MACHINE_EQUIPMENT.includes(equipment ?? "");

/** The default gym, else the gym with most completed workouts (first in list order on a tie), else null. */
export function homeGymId(defaultGymId: string | null, workouts: { gymId?: string | null; status: string }[]): string | null {
  if (defaultGymId) return defaultGymId;
  const counts = new Map<string, number>();
  for (const w of workouts) if (w.gymId && w.status === "COMPLETED") counts.set(w.gymId, (counts.get(w.gymId) ?? 0) + 1);
  let best: string | null = null;
  for (const [gym, n] of counts) if (best === null || n > counts.get(best)!) best = gym;
  return best;
}

/** A machine unknown to machineGym (deleted) counts as the standard machine of the workout's gym. */
export function setupKey(item: { gymMachineId?: string | null }, workoutGymId: string | null | undefined, home: string | null, machineGym: Record<string, string>): SetupKey {
  if (item.gymMachineId && machineGym[item.gymMachineId]) return `m:${item.gymMachineId}`;
  return `g:${workoutGymId ?? home ?? "none"}`;
}

/** One session per item of the exercise with sets, in COMPLETED workouts, oldest first; value = best estimated 1RM. */
export function ratioSessions(workouts: WorkoutLike[], exerciseId: string, home: string | null, machineGym: Record<string, string>): RatioSession[] {
  // The exercise first: this runs for every machine exercise of a workout, over the whole history.
  return workouts
    .filter((w) => w.status === "COMPLETED" && w.items.some((i) => i.exerciseId === exerciseId))
    .sort((a, b) => time(a.workoutDate) - time(b.workoutDate))
    .flatMap((w) =>
      w.items
        .filter((i) => i.exerciseId === exerciseId)
        .map((i) => ({ ...i, sets: repSets(i.sets) }))
        .filter((i) => i.sets.length > 0)
        .map((i) => {
          const values = i.sets.map((s) => estimate1RM(s.weight, s.repetitions));
          const value = Math.max(...values);
          return { workoutId: w.id, date: w.workoutDate, setup: setupKey(i, w.gymId, home, machineGym), usualRatio: i.usualRatio === true, value, reps: i.sets[values.indexOf(value)]!.repetitions };
        }),
    );
}

/** Most sessions wins; a tie goes to the latest session, then the smaller key. */
function pickReference(sessions: RatioSession[]): SetupKey | null {
  const stats = new Map<SetupKey, { n: number; last: number }>();
  for (const s of sessions) {
    const st = stats.get(s.setup) ?? { n: 0, last: -Infinity };
    stats.set(s.setup, { n: st.n + 1, last: Math.max(st.last, time(s.date)) });
  }
  let best: SetupKey | null = null;
  for (const [key, st] of stats) {
    const b = best === null ? null : stats.get(best)!;
    if (!b || st.n > b.n || (st.n === b.n && (st.last > b.last || (st.last === b.last && key < best!)))) best = key;
  }
  return best;
}

/**
 * How far off a factor may be: twice the standard error. The swing seen in the samples is mixed with the normal one
 * (as strong as 3 samples), so two samples that happen to agree do not look exact.
 */
export function ratioMargin(samples: number[], factor: number, noise: number): number {
  const seen = samples.reduce((sum, s) => sum + (s / factor - 1) ** 2, 0);
  return (2 * Math.sqrt((3 * noise ** 2 + seen) / (2 + samples.length))) / Math.sqrt(samples.length);
}

/** `loose`: samples between sets with very different reps; they give a rough factor only. */
function ratioFromSamples(samples: number[], sessions: number, loose: boolean): SetupRatio {
  if (samples.length === 0) return { factor: null, status: "unknown", samples: 0, sessions };
  const m = median(samples);
  const inRange = samples.filter((s) => Math.abs(s / m - 1) <= OUTLIER_SHARE + EPS);
  // An even count can put the median far from every sample; then nothing is an outlier and all are kept.
  const kept = samples.length >= SURE_SAMPLES && inRange.length > 0 ? inRange : samples;
  const factor = median(kept);
  const sure = !loose && kept.length >= SURE_SAMPLES && kept.every((s) => Math.abs(s / factor - 1) <= SURE_SPREAD + EPS);
  return { factor, status: sure ? "sure" : "rough", samples: samples.length, sessions, margin: ratioMargin(kept, factor, loose ? LOOSE_NOISE : SAMPLE_NOISE) };
}

/** The setup with most sessions in the 90 days before `at`, else ever. */
function referenceAt(own: RatioSession[], at: string): SetupKey | null {
  const until = time(at);
  const recent = own.filter((s) => {
    const age = until - time(s.date);
    return age >= 0 && age <= REFERENCE_RECENT_DAYS * DAY;
  });
  return pickReference(recent.length > 0 ? recent : own);
}

export function machineRatios(sessions: RatioSession[], now: string): RatioResult {
  const own = sessions.filter((s) => !s.usualRatio);
  const reference = referenceAt(own, now);
  const setups: Record<SetupKey, SetupRatio> = {};
  if (reference === null) return { reference, setups };

  // "The same" was said about the usual machine of that day; a new favourite must not take those sessions over (ADR 166).
  const same: Record<SetupKey, SetupKey> = {};
  for (const key of new Set(sessions.filter((s) => s.usualRatio).map((s) => s.setup))) {
    const first = sessions.filter((s) => s.usualRatio && s.setup === key).reduce((a, b) => (time(b.date) < time(a.date) ? b : a));
    const target = referenceAt(own.filter((s) => s.setup !== key && time(s.date) <= time(first.date)), first.date);
    if (target !== null && target !== reference) same[key] = target;
  }
  const placed = sessions.map((s) => (s.usualRatio ? { ...s, setup: same[s.setup] ?? reference } : s));
  const refSessions = placed.filter((s) => s.setup === reference);
  // Dates are read once: every session is compared with every one of the reference.
  const refTimes = refSessions.map((r) => time(r.date));
  setups[reference] = { factor: 1, status: "reference", samples: 0, sessions: refSessions.length };
  for (const key of new Set(placed.map((s) => s.setup))) {
    if (key === reference) continue;
    const onKey = placed.filter((s) => s.setup === key);
    const samples: number[] = [];
    const looseSamples: number[] = [];
    for (const s of onKey) {
      const at = time(s.date);
      const near = refSessions.filter((_, i) => Math.abs(refTimes[i]! - at) <= RATIO_WINDOW_DAYS * DAY);
      const alike = near.filter((r) => Math.abs((r.reps ?? 0) - (s.reps ?? 0)) <= REPS_APART);
      const levels = (alike.length > 0 ? alike : near).map((r) => r.value);
      if (s.value > 0 && levels.length > 0) (alike.length > 0 ? samples : looseSamples).push(median(levels) / s.value);
    }
    // Pairs with similar reps are enough on their own; the others count only when there is nothing better.
    setups[key] = samples.length > 0 ? ratioFromSamples(samples, onKey.length, false) : ratioFromSamples(looseSamples, onKey.length, true);
  }
  // A setup used only as "same as usual" has no own sessions left; it still shows, with the factor of the machine it equals.
  for (const s of sessions) {
    if (!(s.setup in setups)) setups[s.setup] = { factor: setups[same[s.setup] ?? reference]?.factor ?? null, status: "usual", samples: 0, sessions: sessions.filter((x) => x.setup === s.setup).length };
  }
  return { reference, setups, ...(Object.keys(same).length > 0 && { same }) };
}

/**
 * A machine without own samples borrows the median factor the other exercises have on it, as "rough". Only from exercises
 * with the same reference machine: a factor measured against another one says nothing (ADR 166). `stations`: the shared
 * equipment of an exercise (a cable station); there the ordinary machine of a gym is one machine for all of them.
 */
export function withMachinePriors(byExercise: Record<string, RatioResult>, stations: Record<string, string> = {}): Record<string, RatioResult> {
  const out: Record<string, RatioResult> = {};
  for (const [exerciseId, result] of Object.entries(byExercise)) {
    const setups = { ...result.setups };
    const { reference } = result;
    if (reference !== null) {
      const station = stations[exerciseId];
      const others = Object.entries(byExercise)
        .filter(([other, r]) => other !== exerciseId && r.reference === reference && (reference.startsWith("m:") || stations[other] === station))
        .map(([other, r]) => ({ setups: r.setups, sharesOrdinary: !!station && stations[other] === station }));
      for (const key of new Set(others.flatMap((o) => Object.keys(o.setups)))) {
        const current = setups[key];
        if (key === reference || (current && current.samples > 0) || current?.status === "usual") continue;
        const factors = others
          .filter((o) => key.startsWith("m:") || o.sharesOrdinary)
          .map((o) => o.setups[key])
          .filter((s) => s && (s.status === "sure" || s.status === "rough") && s.factor !== null)
          .map((s) => s!.factor as number);
        if (factors.length > 0) setups[key] = { factor: median(factors), status: "rough", samples: 0, sessions: current?.sessions ?? 0, margin: ratioMargin(factors, median(factors), PRIOR_NOISE) };
      }
    }
    out[exerciseId] = { ...result, setups };
  }
  return out;
}

export const effectiveSetup = (key: SetupKey, usualRatio: boolean, ratios: RatioResult): SetupKey => (usualRatio ? (ratios.same?.[key] ?? ratios.reference ?? key) : key);

/** Factor of a setup: 1 for the reference and "usual" setups, null when unknown. */
function factorOf(key: SetupKey, ratios: RatioResult): number | null {
  return key === ratios.reference ? 1 : (ratios.setups[key]?.factor ?? null);
}

/**
 * Converts each point to the reference setup. A point on one setup with an unknown factor goes to `unknown` as it is,
 * with its setup (ADR 037). Dropped (`skipped`): points without a session, or whose workout has the exercise on 2+
 * different effective setups (one factor cannot convert their mixed value).
 */
export function convertSeries<P extends { workoutId: string; value: number }>(
  points: P[],
  sessions: RatioSession[],
  ratios: RatioResult,
): { points: P[]; unknown: (P & { setup: SetupKey })[]; skipped: number } {
  const out: P[] = [];
  const unknown: (P & { setup: SetupKey })[] = [];
  for (const p of points) {
    const setups = new Set(sessions.filter((x) => x.workoutId === p.workoutId).map((s) => effectiveSetup(s.setup, s.usualRatio, ratios)));
    if (setups.size !== 1) continue;
    const setup = [...setups][0]!;
    const factor = factorOf(setup, ratios);
    if (factor === null) unknown.push({ ...p, setup });
    else out.push({ ...p, value: p.value * factor });
  }
  return { points: out, unknown, skipped: points.length - out.length - unknown.length };
}

export function machineHint(a: { current: SetupKey; usualRatio: boolean; sessions: RatioSession[]; ratios: RatioResult; referenceWeight: number | null; step: number; now: string }): MachineHint | null {
  const current = effectiveSetup(a.current, a.usualRatio, a.ratios);
  if (a.usualRatio || current === a.ratios.reference) return null;
  const onSetup = (s: RatioSession) => effectiveSetup(s.setup, s.usualRatio, a.ratios) === current;
  const nowMs = time(a.now);
  // Own results say more than a ratio, however old they are (ADR 166).
  if (a.sessions.some((s) => onSetup(s) && time(s.date) <= nowMs)) return null;
  if (!a.sessions.some((s) => !onSetup(s))) return null;
  const ratio = a.ratios.setups[current];
  const margin = ratio?.margin ?? ROUGH_RANGE;
  if (!ratio || ratio.factor === null || a.referenceWeight === null || margin > MAX_MARGIN) return { kind: "unknown" };
  const w = a.referenceWeight / ratio.factor;
  // Rounded to the step's decimals so 22.4 does not come out as 22.400000000000002.
  const decimals = (String(a.step).split(".")[1] ?? "").length;
  const steps = (n: number) => Number((n * a.step).toFixed(decimals));
  if (ratio.status === "rough") {
    return { kind: "rough", min: steps(Math.round((w * (1 - margin)) / a.step)), max: steps(Math.round((w * (1 + margin)) / a.step)) };
  }
  // 1e-9: 17.5 / (17.5 / 30) is 29.999999999999996, which must still floor to 30.
  return { kind: "sure", weight: steps(Math.floor(w / a.step + 1e-9)) };
}

/** Factor of a setup that may decide something (the reference or a sure one) and how far off it may be, else null. */
export function sureFactor(key: SetupKey, ratios: RatioResult): { factor: number; margin: number } | null {
  if (key === ratios.reference) return { factor: 1, margin: 0 };
  const r = ratios.setups[key];
  return r?.status === "sure" && r.factor !== null ? { factor: r.factor, margin: r.margin ?? ROUGH_RANGE } : null;
}

/** The strength shown on other setups since the last session on the current one, in its scale (ADR 114). */
export interface Elsewhere {
  /** Days since that session. */
  days: number;
  /** Its estimated 1RM against the last one here: -0.1 = 10 % less. */
  change: number;
  /** How far off `change` may be: the margins of both factors and the normal swing of a session. */
  margin: number;
}

/** Null when nothing was done elsewhere since, or a factor is not sure: then the other gym says nothing. */
export function strengthElsewhere(sessions: RatioSession[], ratios: RatioResult, current: SetupKey, now: string): Elsewhere | null {
  const at = (s: RatioSession) => effectiveSetup(s.setup, s.usualRatio, ratios);
  const past = sessions.filter((s) => time(s.date) <= time(now) && s.value > 0).sort((a, b) => time(b.date) - time(a.date));
  const here = past.find((s) => at(s) === current);
  const other = past.find((s) => at(s) !== current);
  if (!here || !other || time(other.date) <= time(here.date)) return null;
  const [to, from] = [sureFactor(current, ratios), sureFactor(at(other), ratios)];
  if (!to || !from) return null;
  return {
    days: Math.floor((time(now) - time(other.date)) / DAY),
    change: (other.value * from.factor) / to.factor / here.value - 1,
    margin: Math.hypot(to.margin, from.margin, SAMPLE_NOISE),
  };
}

/** A set far heavier than last time asks at once; far lighter only once 2+ sets are all light (the first may be a warm-up). */
export function weightJump(setsSoFar: { weight: number; reps: number }[], lastBest: number | null): "heavier" | "lighter" | null {
  if (lastBest === null || setsSoFar.length === 0) return null;
  const e1rms = setsSoFar.map((s) => estimate1RM(s.weight, s.reps));
  if (e1rms.some((e) => e > JUMP_HEAVIER * lastBest + EPS)) return "heavier";
  if (setsSoFar.length >= 2 && Math.max(...e1rms) < JUMP_LIGHTER * lastBest - EPS) return "lighter";
  return null;
}

/** The candidate whose factor explains the current value best, within 15 % of the reference level. */
export function bestMatchingSetup(currentValue: number, referenceLevel: number, ratios: RatioResult, candidates: SetupKey[]): SetupKey | null {
  if (referenceLevel <= 0) return null;
  let best: SetupKey | null = null;
  let bestDiff = Infinity;
  for (const key of candidates) {
    const factor = factorOf(key, ratios);
    const diff = factor === null ? Infinity : Math.abs((currentValue * factor) / referenceLevel - 1);
    if (diff < bestDiff) [best, bestDiff] = [key, diff];
  }
  return bestDiff <= MATCH_SHARE + EPS ? best : null;
}

/**
 * The machine (and "same as usual") of the newest item of the exercise at this gym, any status, current workout excluded.
 * A machine named at another gym counts when that gym is a branch of the same chain (`isBranch`, ADR 163).
 */
export function lastSetupFor(
  workouts: WorkoutLike[],
  exerciseId: string,
  gymKey: string | null,
  excludeWorkoutId: string,
  machineGym: Record<string, string>,
  home: string | null,
  isBranch: (gymId: string) => boolean = () => false,
  /** The machine when the exercise was never done here (`machineOfWorkout`). */
  first: string | null = null,
): { gymMachineId: string | null; usualRatio: boolean } {
  const newestFirst = workouts.filter((w) => w.id !== excludeWorkoutId).sort((a, b) => time(b.workoutDate) - time(a.workoutDate));
  for (const w of newestFirst) {
    for (const i of w.items) {
      if (i.exerciseId !== exerciseId) continue;
      const machine = i.gymMachineId && machineGym[i.gymMachineId] ? i.gymMachineId : null;
      const at = w.gymId ?? home;
      const gym = machine ? machineGym[machine]! : at;
      if (gym === gymKey || (at === gymKey && machine && isBranch(gym!))) return { gymMachineId: machine, usualRatio: i.usualRatio === true };
    }
  }
  return { gymMachineId: first, usualRatio: false };
}
