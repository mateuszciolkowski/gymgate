/**
 * Records of the public workout page (ADR 156), by the rule of both clients (ADR 162). A copy of `workoutRecords` from
 * frontend/src/utils/workoutSummary.ts and of the machine ratio it needs (machineRatio.ts); the shared fixture
 * shared/parity/workoutRecords.json keeps the three in step.
 */
interface RecordSet {
  weight: string | number;
  repetitions: number;
  durationSeconds?: number | null;
  warmUp?: boolean | null;
}
interface HistoryItem {
  exerciseId: string;
  gymMachineId?: string | null;
  usualRatio?: boolean;
  exercise?: { equipment?: string | null };
  sets: RecordSet[];
}
export interface HistoryWorkout {
  id: string;
  status: string;
  workoutDate: string;
  gymId?: string | null;
  items: HistoryItem[];
}
export interface WorkoutRecord {
  exerciseId: string;
  weight: number;
  reps: number;
  seconds?: number;
}
export interface RecordPlace {
  home: string | null;
  machineGym: Record<string, string>;
}

const round1 = (n: number) => Number(n.toFixed(1));
const estimate1RM = (weight: number | string, reps: number) => (reps === 1 ? round1(Number(weight)) : round1(Number(weight) * (1 + reps / 30)));
const isTimedSet = (s: RecordSet) => (s.durationSeconds ?? 0) > 0;
const repSets = (sets: readonly RecordSet[]) => sets.filter((s) => !s.warmUp && !isTimedSet(s));
const timedSets = (sets: readonly RecordSet[]) => sets.filter((s) => !s.warmUp && isTimedSet(s));
const timeResult = (s: RecordSet) => ({ seconds: s.durationSeconds ?? 0, weight: Number(s.weight) || 0 });
type TimeResult = ReturnType<typeof timeResult>;
const beatsTime = (a: TimeResult, b: TimeResult) => a.seconds > b.seconds || (a.seconds === b.seconds && a.weight > b.weight);

const RATIO_WINDOW_DAYS = 21;
const REFERENCE_RECENT_DAYS = 90;
const OUTLIER_SHARE = 0.25;
const SURE_SPREAD = 0.1;
const SURE_SAMPLES = 3;
const ROUGH_RANGE = 0.1;
const SAMPLE_NOISE = 0.06;
const LOOSE_NOISE = 0.1;
const REPS_APART = 5;
const EPS = 1e-9;

type SetupKey = string;
type RatioStatus = "reference" | "usual" | "sure" | "rough" | "unknown";
interface SetupRatio {
  factor: number | null;
  status: RatioStatus;
  samples: number;
  sessions: number;
  /** How far off the factor may be, e.g. 0.07 = ±7 % (ADR 114); missing when nothing was measured. */
  margin?: number;
}
interface RatioResult {
  reference: SetupKey | null;
  setups: Record<SetupKey, SetupRatio>;
}
interface RatioSession {
  workoutId: string;
  date: string;
  setup: SetupKey;
  usualRatio: boolean;
  value: number;
  /** Reps of the set behind `value`. */
  reps?: number;
}

const DAY = 86_400_000;
const time = (iso: string) => new Date(iso).getTime();
const within = (a: string, b: string, days: number) => Math.abs(time(a) - time(b)) <= days * DAY;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
};

const MACHINE_EQUIPMENT = ["MACHINE", "PLATE_LOADED", "CABLE"];
const isMachineExercise = (equipment: string | null | undefined): boolean => MACHINE_EQUIPMENT.includes(equipment ?? "");

/** A machine unknown to machineGym (deleted) counts as the standard machine of the workout's gym. */
function setupKey(item: { gymMachineId?: string | null }, workoutGymId: string | null | undefined, home: string | null, machineGym: Record<string, string>): SetupKey {
  if (item.gymMachineId && machineGym[item.gymMachineId]) return `m:${item.gymMachineId}`;
  return `g:${workoutGymId ?? home ?? "none"}`;
}

/** One session per item of the exercise with sets, in COMPLETED workouts, oldest first; value = best estimated 1RM. */
function ratioSessions(workouts: HistoryWorkout[], exerciseId: string, home: string | null, machineGym: Record<string, string>): RatioSession[] {
  return workouts
    .filter((w) => w.status === "COMPLETED")
    .sort((a, b) => time(a.workoutDate) - time(b.workoutDate))
    .flatMap((w) =>
      w.items
        .map((i) => ({ ...i, sets: repSets(i.sets) }))
        .filter((i) => i.exerciseId === exerciseId && i.sets.length > 0)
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
function ratioMargin(samples: number[], factor: number, noise: number): number {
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

function machineRatios(sessions: RatioSession[], now: string): RatioResult {
  const own = sessions.filter((s) => !s.usualRatio);
  const recent = own.filter((s) => time(s.date) <= time(now) && time(now) - time(s.date) <= REFERENCE_RECENT_DAYS * DAY);
  const reference = pickReference(recent.length > 0 ? recent : own);
  const setups: Record<SetupKey, SetupRatio> = {};
  if (reference === null) return { reference, setups };

  const placed = sessions.map((s) => (s.usualRatio ? { ...s, setup: reference } : s));
  const refSessions = placed.filter((s) => s.setup === reference);
  setups[reference] = { factor: 1, status: "reference", samples: 0, sessions: refSessions.length };
  for (const key of new Set(placed.map((s) => s.setup))) {
    if (key === reference) continue;
    const onKey = placed.filter((s) => s.setup === key);
    const samples: number[] = [];
    const looseSamples: number[] = [];
    for (const s of onKey) {
      const near = refSessions.filter((r) => within(r.date, s.date, RATIO_WINDOW_DAYS));
      const alike = near.filter((r) => Math.abs((r.reps ?? 0) - (s.reps ?? 0)) <= REPS_APART);
      const levels = (alike.length > 0 ? alike : near).map((r) => r.value);
      if (s.value > 0 && levels.length > 0) (alike.length > 0 ? samples : looseSamples).push(median(levels) / s.value);
    }
    // Pairs with similar reps are enough on their own; the others count only when there is nothing better.
    setups[key] = samples.length > 0 ? ratioFromSamples(samples, onKey.length, false) : ratioFromSamples(looseSamples, onKey.length, true);
  }
  // A setup used only as "same as usual" has no own sessions left; it still shows, at factor 1.
  for (const s of sessions) {
    if (!(s.setup in setups)) setups[s.setup] = { factor: 1, status: "usual", samples: 0, sessions: sessions.filter((x) => x.setup === s.setup).length };
  }
  return { reference, setups };
}

const effectiveSetup = (key: SetupKey, usualRatio: boolean, ratios: RatioResult): SetupKey => (usualRatio ? (ratios.reference ?? key) : key);

/** Factor of a setup that may decide something (the reference or a sure one) and how far off it may be, else null. */
function sureFactor(key: SetupKey, ratios: RatioResult): { factor: number; margin: number } | null {
  if (key === ratios.reference) return { factor: 1, margin: 0 };
  const r = ratios.setups[key];
  return r?.status === "sure" && r.factor !== null ? { factor: r.factor, margin: r.margin ?? ROUGH_RANGE } : null;
}

/** Earlier workouts on a machine before a result there can be a record, unless the exercise was first done on it (ADR 162). */
const SETTLED_WORKOUTS = 3;

/**
 * Records of each finished workout (ADR 093, #501): the exercises whose best set beat every earlier workout, with that
 * set, in workout order. Workouts without a record are left out. The kilograms of two machines are not the same, so an
 * exercise on machines beats the earlier results of the same machine, and none of another one that is clearly better
 * after conversion (ADR 162).
 */
export function workoutRecords(workouts: readonly HistoryWorkout[], place: RecordPlace): Map<string, WorkoutRecord[]> {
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
