/**
 * Start screen (#404, ADR 056): the plans to start with one tap and up to two hints from the user's own data.
 * No new training rules: the target hint is the progression assistant's advice (ADR 020) and the progress hint reads
 * the exercise stats' trend (exerciseInsights). The PWA has the same module in `frontend/src/utils/homeHints.ts`;
 * both are checked by `shared/parity/homeHints.json`.
 */
import { formatNumber } from "./numberFormat";
import { setsWord } from "./formatters";
import { exerciseHistory, exerciseRepRange, exerciseTargetSets, progressionAdvice, suggestsFor, type ProgressionSettings } from "./progression";
import { homeGymId, isMachineExercise } from "./machineRatio";
import { exerciseInsights, sessionSeries } from "./strengthMetrics";
import { isTimedSet, repSets } from "./timedSets";
import { adviceStep, settableWeight, unitKey, weightText, type WeightUnit } from "./weightUnit";
import { startPlans } from "./workoutDates";

export const QUICK_START_MAX = 3;
/** The progress hint speaks about the last two weeks only, and only with enough sessions to show a trend. */
const PROGRESS_RECENT_DAYS = 14;
const PROGRESS_MIN_SESSIONS = 3;

interface PlanLike {
  id: string;
  creatorUserId: string | null;
  isFavorite?: boolean;
}

/**
 * Plans on the start screen: only the favourites (none = no section, owner #404); the one done longest ago first (the next one
 * in a rotation such as A/B), never-done ones after them in list order; at most QUICK_START_MAX.
 */
export function quickStartPlans<P extends PlanLike>(
  plans: readonly P[],
  workouts: readonly { workoutPlanId?: string | null; workoutDate: string; status: string }[],
  userId: string | undefined,
): P[] {
  const pool = startPlans(plans, userId).favorites;
  const lastDone = new Map<string, number>();
  for (const w of workouts) {
    if (w.status !== "COMPLETED" || !w.workoutPlanId) continue;
    lastDone.set(w.workoutPlanId, Math.max(lastDone.get(w.workoutPlanId) ?? 0, Date.parse(w.workoutDate)));
  }
  const at = (p: P) => lastDone.get(p.id) ?? Infinity;
  return [...pool].sort((a, b) => (at(a) === at(b) ? 0 : at(a) < at(b) ? -1 : 1)).slice(0, QUICK_START_MAX);
}

export interface HomeHint {
  kind: "target" | "progress";
  exerciseId: string;
  title: string;
  detail: string;
}

interface HintWorkout {
  id: string;
  status: string;
  workoutDate: string;
  createdAt: string;
  gymId?: string | null;
  items: Array<{
    exerciseId: string;
    gymMachineId?: string | null;
    exercise: { id: string; name: string; muscleGroups: string[]; primaryMuscleGroups?: string[] | null; compound?: boolean | null; equipment?: string | null };
    sets: Array<{ setNumber: number; weight: string; repetitions: number; durationSeconds?: number | null; warmUp?: boolean | null }>;
  }>;
}

interface HintPlan {
  items: Array<{ exerciseId: string; orderInPlan: number; exercise: { name: string } }>;
}

/** Finished workouts without their timed (ADR 128) and warm-up sets (ADR 154): hints and drops are about weight and repetitions. */
const countedOnly = (workouts: HintWorkout[]): HintWorkout[] =>
  workouts.filter((w) => w.status === "COMPLETED").map((w) => (w.items.some((i) => i.sets.some((s) => s.warmUp || isTimedSet(s))) ? { ...w, items: w.items.map((i) => ({ ...i, sets: repSets(i.sets) })) } : w));

/** The unit remembered for a machine (`unitKey`, ADR 085). */
type UnitOf = (key: string) => WeightUnit;

/** Where an item was done: its named machine, else the workout's gym (no gym = the home one). */
const placeOf = (w: HintWorkout, i: { gymMachineId?: string | null }, home: string | null) => (i.gymMachineId ? `m:${i.gymMachineId}` : `g:${w.gymId ?? home ?? "none"}`);

/**
 * The workouts with the exercise only where its newest session was (ADR 102): the same machine in another gym weighs differently,
 * so a visit there is neither a drop nor a record.
 */
function atLastPlace(done: HintWorkout[], exerciseId: string, home: string | null, everyExercise: boolean): HintWorkout[] {
  let last: { at: number; place: string; equipment?: string | null } | null = null;
  for (const w of done)
    for (const i of w.items)
      if (i.exerciseId === exerciseId && i.sets.length > 0 && (!last || Date.parse(w.workoutDate) > last.at)) last = { at: Date.parse(w.workoutDate), place: placeOf(w, i, home), equipment: i.exercise.equipment };
  if (!last || !(everyExercise || isMachineExercise(last.equipment))) return done;
  const { place } = last;
  return done.map((w) => ({ ...w, items: w.items.filter((i) => i.exerciseId !== exerciseId || placeOf(w, i, home) === place) }));
}

/** The assistant's advice for the first exercise of `plan` that has one (a weight step preferred); null with suggestions off. */
function targetHint(done: HintWorkout[], now: Date, plan: HintPlan | null, settings: ProgressionSettings, step: number, bodyKg: number | null, unitOf: UnitOf, home: string | null): HomeHint | null {
  if (!plan || !settings.enabled) return null;
  // A machine's sessions in another gym do not count (ADR 102), as on the workout screen.
  const history = exerciseHistory(
    done.map((w) => ({ ...w, items: w.items.filter((i) => !isMachineExercise(i.exercise.equipment) || (w.gymId ?? home) === home) })),
    { id: "", workoutDate: now.toISOString() },
  );
  const newestFirst = [...done].sort((a, b) => Date.parse(b.workoutDate) - Date.parse(a.workoutDate));
  const advices = [...plan.items]
    .sort((a, b) => a.orderInPlan - b.orderInPlan)
    .flatMap((item) => {
      const last = newestFirst.flatMap((w) => w.items.map((i) => ({ ...i, gymId: w.gymId }))).find((i) => i.exerciseId === item.exerciseId && i.sets.length > 0);
      // ponytail: a named machine's setups are compared only on the workout screen (#304); here it is skipped.
      if (!last || last.gymMachineId || !suggestsFor(item.exerciseId, settings)) return [];
      // Last done in another gym: which one is next is not known, so nothing is proposed.
      if (isMachineExercise(last.exercise.equipment) && (last.gymId ?? home) !== home) return [];
      const progression = { ...settings, ...exerciseRepRange(last.exercise, settings, history.get(item.exerciseId)?.usualReps), targetSets: exerciseTargetSets(item.exerciseId, settings).sets };
      const unit = unitOf(unitKey(item.exerciseId, null, last.gymId ?? home));
      const advice = progressionAdvice(history.get(item.exerciseId), progression, adviceStep(step, unit), last.exercise.equipment === "BODYWEIGHT" ? bodyKg : null);
      // A weaker session has its own note (`dipNote`); a lighter start is said on the exercise card (ADR 114).
      return advice && advice.kind !== "back" && advice.kind !== "less" ? [{ name: item.exercise.name, exerciseId: item.exerciseId, advice, unit }] : [];
    });
  const pick = advices.find((a) => a.advice.kind === "weight") ?? advices[0];
  if (!pick) return null;
  const { advice, name, exerciseId, unit } = pick;
  const weight = weightText(settableWeight(advice.weight, unit, step), unit);
  if (advice.kind === "weight") return { kind: "target", exerciseId, title: `Dziś spróbuj ${weight}`, detail: `${name} · ${advice.sets} × ${advice.reps} powt.` };
  if (advice.kind === "set") return { kind: "target", exerciseId, title: "Dziś 1 seria więcej", detail: `${name} · ${advice.sets} ${setsWord(advice.sets)}` };
  return { kind: "target", exerciseId, title: "Dziś 1 powtórzenie więcej", detail: Number(advice.weight) > 0 ? `${name} · ${weight}` : name };
}

/**
 * The exercise whose last session (recent, with a trend behind it) set an e1RM record, the biggest 4-week gain first.
 * With a next plan only its exercises count (ADR 071).
 */
function progressHint(done: HintWorkout[], now: Date, plan: HintPlan | null, home: string | null): HomeHint | null {
  const names = new Map<string, string>();
  const inPlan = plan && new Set(plan.items.map((i) => i.exerciseId));
  for (const w of done) for (const i of w.items) if (!inPlan || inPlan.has(i.exerciseId)) names.set(i.exerciseId, i.exercise.name);
  let best: { exerciseId: string; name: string; change: number } | null = null;
  for (const [exerciseId, name] of names) {
    const series = sessionSeries(atLastPlace(done, exerciseId, home, false), exerciseId, "e1rm");
    if (series.length < PROGRESS_MIN_SESSIONS) continue;
    const t = exerciseInsights(series, now);
    if (t.sessionsSinceRecord !== 0 || t.daysSinceLast === null || t.daysSinceLast > PROGRESS_RECENT_DAYS) continue;
    if (t.e1rmChange4w === null || t.e1rmChange4w <= 0 || (best && t.e1rmChange4w <= best.change)) continue;
    best = { exerciseId, name, change: t.e1rmChange4w };
  }
  return best && {
    kind: "progress",
    exerciseId: best.exerciseId,
    title: `Ostatnio dobrze Ci idzie: ${best.name}`,
    detail: `Rekord w ostatnim treningu, +${formatNumber(best.change, 1)}% siły w 4 tygodnie`,
  };
}

/**
 * Up to two hints for the start screen: the target for the next plan (only with suggestions on), then the recent
 * progress on another exercise of that plan (of any exercise when there is no next plan). Only completed workouts count; nothing is said when the data is thin.
 * `bodyKg`: today's body weight when weight tracking and "Sugestie korzystają z wagi" are both on (ADR 039, 053).
 */
export function homeHints(workouts: HintWorkout[], now: Date, plan: HintPlan | null, settings: ProgressionSettings, step: number, bodyKg: number | null, unitOf: UnitOf = () => "kg", defaultGymId: string | null = null): HomeHint[] {
  const done = countedOnly(workouts);
  const home = homeGymId(defaultGymId, done);
  const target = targetHint(done, now, plan, settings, step, bodyKg, unitOf, home);
  const progress = progressHint(done, now, plan, home);
  return [target, progress?.exerciseId === target?.exerciseId ? null : progress].filter((h): h is HomeHint => h !== null);
}

export interface DipNote {
  exerciseId: string;
  title: string;
  detail: string;
}

/** A lighter weight kept for longer than this many sessions is the usual one now, not a weaker spell. */
const DIP_MAX_SESSIONS = 3;
const LIGHTER = ["", "", "Dwa", "Trzy"];

/**
 * A gentle note on Start (ADR 062, 088, 143): in the newest completed workout (within 14 days), the exercise whose heaviest
 * set was lighter two or three sessions in a row in the same gym (ADR 102), the biggest drop first. One weaker session says
 * nothing, and neither does a newest one that already goes up; null when nothing is left.
 */
export function dipNote(workouts: HintWorkout[], now: Date, defaultGymId: string | null = null): DipNote | null {
  const done = countedOnly(workouts);
  const home = homeGymId(defaultGymId, done);
  const last = [...done].sort((a, b) => Date.parse(b.workoutDate) - Date.parse(a.workoutDate))[0];
  if (!last || now.getTime() - Date.parse(last.workoutDate) > PROGRESS_RECENT_DAYS * 86_400_000) return null;
  let dip: (DipNote & { drop: number }) | null = null;
  for (const item of last.items) {
    const series = sessionSeries(atLastPlace(done, item.exerciseId, home, true), item.exerciseId, "weight");
    const at = series.findIndex((p) => p.workoutId === last.id);
    if (at < 0 || series[at]!.value <= 0) continue;
    const after = series[at]!.value;
    // Back over the sessions that never went up, to the weight before the weaker ones.
    let from = at;
    while (from > 0 && at - from < DIP_MAX_SESSIONS && series[from - 1]!.value >= series[from]!.value) from--;
    const before = series[from]!.value;
    const weaker = series.slice(from, at + 1).filter((p) => p.value < before).length;
    if (weaker < 2) continue;
    const drop = (before - after) / before;
    if (dip && drop <= dip.drop) continue;
    dip = {
      exerciseId: item.exerciseId,
      drop,
      title: `Ostatnio słabiej: ${item.exercise.name}`,
      detail: `${LIGHTER[weaker]} ostatnie treningi lżej: ${formatNumber(after)} kg, wcześniej ${formatNumber(before)} kg. Tak bywa, wracaj do ${formatNumber(before)} kg spokojnie, po trochu.`,
    };
  }
  return dip && { exerciseId: dip.exerciseId, title: dip.title, detail: dip.detail };
}
