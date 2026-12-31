// Pure machine logic of the workout and the "Maszyny" tab (#304). Identical in the app (mobile/src/domain/machineSetups.ts); fixture
// shared/parity/machineSetups.json.
import { sameChain } from "./gymSearch";
import { isShared, machineFits, ordinaryRow, stationName, stationOf, type MachineRow, type StationExercise } from "./myMachines";
import { workSets } from "./timedSets";
import {
  effectiveSetup,
  homeGymId,
  isMachineExercise,
  MATCH_SHARE,
  machineHint,
  machineRatios,
  OWN_HISTORY_DAYS,
  ratioSessions,
  setupKey,
  strengthElsewhere,
  withMachinePriors,
  type MachineHint,
  type RatioStatus,
  type RatioResult,
  type SetupKey,
} from "./machineRatio";
import { adviceStep, settableWeight, unitKey, weightText, type WeightUnit } from "./weightUnit";
import type { Workout } from "./types";

/** One row of "Na której maszynie?": the standard machine of the gym or one of the user's machines there. */
export interface MachineChoice {
  key: SetupKey;
  gymMachineId: string | null;
  /** "Zwykła maszyna · Dom", "Brama szeroka · Dom". */
  label: string;
  /** The user's name for it; null for an ordinary one without a name. */
  name: string | null;
  /** Its row, also for a named ordinary one; null when it has none yet. */
  rowId: string | null;
  thumb: string | null;
}

/** What a list of machines calls one: without the gym when it is the gym of the workout, as that of the first one is. */
export function choiceName(choices: readonly MachineChoice[], c: MachineChoice): string {
  const gym = choices[0]?.label.split(" · ").slice(1).join(" · ");
  return gym && c.label.endsWith(` · ${gym}`) ? c.label.slice(0, -gym.length - 3) : c.label;
}

/** The machine of another branch the exercise was last done on. */
export interface ChainMachine {
  /** "Zdrofit, Saska 1", or with a named machine "Brama szeroka · Zdrofit, Saska 1". */
  from: string;
  /** Top weight there last time, in kg. */
  weight: number;
  /** What "Tak" stores on the item: the named machine itself, or "same as usual" for the ordinary one. */
  same: { gymMachineId: string | null; usualRatio: boolean };
}

/** What the workout shows about the machine of one item of a machine-type exercise (#304). */
export interface ItemMachineView {
  /** Raw setup of the item (a deleted machine counts as standard). */
  setup: SetupKey;
  gymMachineId: string | null;
  usualRatio: boolean;
  /** "<machine> · <gym>" of the current setup. */
  label: string;
  /** Chip under the name: the gym has machines, the exercise has sessions on 2+ setups (priors from other exercises do not count), or the item is off the reference. */
  showChip: boolean;
  choices: MachineChoice[];
  /** Gym new machines are added to; null when the workout has no gym and there is no home gym. */
  gymId: string | null;
  /** The question whether the weights are the same makes sense: already "Tak", or off the reference with no sure factor. */
  canUsual: boolean;
  hint: MachineHint | null;
  /** The machine this one is compared with, the top weight of its newest completed session and where it is: `w „Dom”`. */
  reference: SetupKey | null;
  referenceWeight: number | null;
  referencePlace: string;
  /** Best estimated 1RM of the newest completed session on the item's setup within 28 days (weightJump). */
  lastBest: number | null;
  /** Best estimated 1RM of the newest completed session on the reference (bestMatchingSetup). */
  referenceLevel: number | null;
  /**
   * First session on this setup while the exercise has history on another one (#332): the first logged set is the
   * "Punkt wyjścia". Display only: history is per setup (ADR 035 rule 7), so that set is already the reference next time.
   */
  newSetup: boolean;
  /** First time at this branch of a chain, done before at another one: the question "Ta sama maszyna?" (ADR 155, 163). */
  chain: ChainMachine | null;
  ratios: RatioResult;
}

/** One question for `usualRatio` in plain words (ADR 165, 166); "Tak" counts the results of both machines together. `weight`: the last one on the reference, with its unit. */
export const sameWeightQuestion = (place: string, weight: string | null): string =>
  weight ? `Czy ${weight} jest tu tak samo ciężkie jak ${place}?` : `Czy ciężary są tu takie same jak ${place}?`;

/** Where a setup is, inside a sentence: `na „Brama wąska · Dom”`, and only the gym for a machine of one exercise without a name: `w „Dom”` (ADR 166). */
export function setupPlace(key: SetupKey | null, machines: ReadonlyArray<MachineRow>, gymNames: Record<string, string>, exercise: StationExercise): string {
  const gym = key?.startsWith("g:") ? key.slice(2) : null;
  if (key && (!gym || isShared(stationOf(exercise)) || ordinaryRow(machines, gym, exercise))) return `na „${setupLabel(key, machines, gymNames, exercise)}”`;
  return gym && gymNames[gym] ? `w „${gymNames[gym]}”` : "tam, gdzie ćwiczysz najczęściej";
}

/** The place whose unit (kg or lb) a weight on this setup is shown in (ADR 085). */
export const setupUnitKey = (exerciseId: string, key: SetupKey | null): string =>
  key?.startsWith("m:") ? key : unitKey(exerciseId, null, !key || key === "g:none" ? null : key.slice(2));

/** The line above the first set on a machine new to the user: what they do elsewhere and, when known, how much that is here (ADR 166). */
export function newMachineLine(view: Pick<ItemMachineView, "hint" | "referenceWeight" | "referencePlace">, units: { here: WeightUnit; there: WeightUnit }, stepKg: number): string | null {
  const { hint, referenceWeight, referencePlace } = view;
  if (!hint || !referenceWeight) return null;
  const here = (kg: number) => weightText(settableWeight(String(kg), units.here, stepKg), units.here);
  const line = `Ostatnio ${referencePlace}: ${weightText(referenceWeight, units.there)}`;
  if (hint.kind === "unknown") return line;
  const [min, max] = hint.kind === "sure" ? [hint.weight, hint.weight] : [hint.min, hint.max];
  return `${line}, tu to ok. ${here(min) === here(max) ? here(max) : `${here(min).replace(` ${units.here}`, "")}-${here(max)}`}`;
}

/** After the first sets on a new machine: ask whether it is as heavy, only when the result is close; clearly different needs no question (ADR 166). `value`: best estimated 1RM so far. */
export const asksSame = (view: Pick<ItemMachineView, "canUsual" | "usualRatio" | "hint" | "referenceLevel">, value: number): boolean =>
  view.canUsual && !view.usualRatio && view.hint?.kind === "unknown" && !!view.referenceLevel && Math.abs(value / view.referenceLevel - 1) <= MATCH_SHARE;

/** "<machine> · <gym>" of a setup: "Brama szeroka · Dom", and "Zwykła maszyna · Dom" until the ordinary one has a name (ADR 165); without a gym name only the machine. */
export function setupLabel(key: SetupKey, machines: ReadonlyArray<MachineRow>, gymNames: Record<string, string>, exercise: StationExercise): string {
  const withGym = (name: string, id: string | null) => (id && gymNames[id] ? `${name} · ${gymNames[id]}` : name);
  const machine = key.startsWith("m:") ? machines.find((m) => `m:${m.id}` === key) : undefined;
  if (machine) return withGym(machine.name, machine.gymId);
  const gym = key.slice(2) === "none" ? null : key.slice(2);
  return withGym(ordinaryRow(machines, gym, exercise)?.name ?? stationName(stationOf(exercise)), gym);
}

type ItemLike = { exerciseId: string; gymMachineId?: string | null; usualRatio?: boolean };

const DAY = 86_400_000;

/**
 * Machines, ratios and hints of the open workout (decisions of Task 8): ratios of every machine-type exercise of the
 * workout with priors shared between them; `setupOf`/`currentSetupOf` restrict "Ostatnio" and the assistant to the
 * item's setup (other exercises: one setup "all").
 */
export function machineContext(a: {
  workout: Workout;
  workouts: Workout[];
  machines: ReadonlyArray<MachineRow>;
  gymNames: Record<string, string>;
  defaultGymId: string | null;
  step: number;
  now: string;
}) {
  const machineGym = Object.fromEntries(a.machines.map((m) => [m.id, m.gymId]));
  const home = homeGymId(a.defaultGymId, a.workouts);
  const gymId = a.workout.gymId ?? home;
  const machineItems = a.workout.items.filter((i) => isMachineExercise(i.exercise.equipment));
  const exerciseIds = [...new Set(machineItems.map((i) => i.exerciseId))];
  const sessions = Object.fromEntries(exerciseIds.map((id) => [id, ratioSessions(a.workouts, id, home, machineGym)]));
  // What is known about a cable station from any exercise helps the others done on it (ADR 166).
  const known = new Map(a.workouts.concat(a.workout).flatMap((w) => w.items).map((i) => [i.exerciseId, i.exercise]));
  const stations: Record<string, string> = {};
  for (const [id, e] of known) {
    const station = e && stationOf({ id, name: e.name, equipment: e.equipment });
    if (station && isShared(station)) stations[id] = station;
  }
  const used = new Set(exerciseIds.flatMap((id) => stations[id] ?? []));
  const others = Object.keys(stations).filter((id) => !(id in sessions) && used.has(stations[id]!));
  const byExercise = Object.fromEntries([...exerciseIds, ...others].map((id) => [id, machineRatios(sessions[id] ?? ratioSessions(a.workouts, id, home, machineGym), a.now)]));
  const withPriors = withMachinePriors(byExercise, stations);
  const ratios = Object.fromEntries(exerciseIds.map((id) => [id, withPriors[id]!]));

  const setupOf = (w: { gymId?: string | null }, item: ItemLike): SetupKey => {
    const r = ratios[item.exerciseId];
    return r ? effectiveSetup(setupKey(item, w.gymId, home, machineGym), item.usualRatio === true, r) : "all";
  };
  const currentSetupOf = (exerciseId: string): SetupKey => {
    const item = machineItems.find((i) => i.exerciseId === exerciseId);
    return item ? setupOf(a.workout, item) : "all";
  };

  /** What the other gyms say about this exercise since it was last done on the current setup (ADR 114). */
  const elsewhereOf = (exerciseId: string) => {
    const r = ratios[exerciseId];
    return r ? strengthElsewhere(sessions[exerciseId]!.filter((s) => s.workoutId !== a.workout.id), r, currentSetupOf(exerciseId), a.now) : null;
  };

  const isBranch = (other: string | null | undefined) => !!other && !!gymId && other !== gymId && sameChain(a.gymNames[other], a.gymNames[gymId]);
  /** The ordinary machine, then the named ones this exercise is done on here (ADR 165), then those of the other branches: it may be the same one (ADR 163). */
  const choicesOf = (exercise: StationExercise): MachineChoice[] => {
    const usedHere = new Set(a.workouts.concat(a.workout).flatMap((w) => w.items).filter((i) => i.exerciseId === exercise.id).map((i) => i.gymMachineId));
    const ordinary = ordinaryRow(a.machines, gymId, exercise);
    const named = a.machines.filter((m) => !m.ordinary && (usedHere.has(m.id) || machineFits(m, exercise)));
    const key = `g:${gymId ?? "none"}`;
    return [
      { key, gymMachineId: null, label: setupLabel(key, a.machines, a.gymNames, exercise), name: ordinary?.name ?? null, rowId: ordinary?.id ?? null, thumb: ordinary?.thumb ?? null },
      ...[...named.filter((m) => m.gymId === gymId), ...named.filter((m) => isBranch(m.gymId))].map((m) => ({
        key: `m:${m.id}`, gymMachineId: m.id, label: setupLabel(`m:${m.id}`, a.machines, a.gymNames, exercise), name: m.name, rowId: m.id, thumb: m.thumb ?? null,
      })),
    ];
  };

  const nowMs = new Date(a.now).getTime();
  const items = new Map<string, ItemMachineView>();
  for (const item of machineItems) {
    const r = ratios[item.exerciseId]!;
    const exercise = { id: item.exerciseId, name: item.exercise.name, equipment: item.exercise.equipment };
    const label = (key: SetupKey) => setupLabel(key, a.machines, a.gymNames, exercise);
    const choices = choicesOf(exercise);
    const own = sessions[item.exerciseId]!.filter((s) => s.workoutId !== a.workout.id);
    const setup = setupKey(item, a.workout.gymId, home, machineGym);
    const usualRatio = item.usualRatio === true;
    const newestOn = (key: SetupKey | null) => [...own].reverse().find((s) => effectiveSetup(s.setup, s.usualRatio, r) === key);
    const reference = usualRatio ? effectiveSetup(setup, true, r) : r.reference;
    const ref = newestOn(reference);
    const last = newestOn(effectiveSetup(setup, usualRatio, r));
    /** Top weight of a session; the exercise can be in that workout twice, on another machine too: only the items on `key` count. */
    const topWeight = (workoutId: string, key: SetupKey): number | null => {
      const w = a.workouts.find((x) => x.id === workoutId);
      return w ? Math.max(...w.items.filter((i) => i.exerciseId === item.exerciseId && setupOf(w, i) === key).flatMap((i) => workSets(i.sets).map((s) => Number(s.weight)))) : null;
    };
    const referenceWeight = ref && reference ? topWeight(ref.workoutId, reference) : null;
    // The newest session at another branch: on a named machine, or on the ordinary one when "same as usual" means it.
    const there = last || usualRatio || !setup.startsWith("g:")
      ? undefined
      : [...own].reverse().find((s) => {
          const key = effectiveSetup(s.setup, s.usualRatio, r);
          return key.startsWith("m:") ? isBranch(machineGym[key.slice(2)]) : key === r.reference && isBranch(key.slice(2));
        });
    const thereKey = there && effectiveSetup(there.setup, there.usualRatio, r);
    const thereWeight = there ? topWeight(there.workoutId, thereKey!) : null;
    const named = thereKey?.startsWith("m:") ? thereKey.slice(2) : null;
    items.set(item.id, {
      setup,
      gymMachineId: setup.startsWith("m:") ? setup.slice(2) : null,
      usualRatio,
      label: label(setup),
      showChip: choices.some((c) => c.gymMachineId && machineGym[c.gymMachineId] === gymId) || Object.values(r.setups).filter((s) => s.sessions > 0).length >= 2 || (r.reference !== null && setup !== r.reference),
      choices,
      gymId,
      canUsual: usualRatio || (r.reference !== null && setup !== r.reference && r.setups[setup]?.status !== "sure"),
      hint: machineHint({ current: setup, usualRatio, sessions: sessions[item.exerciseId]!, ratios: r, referenceWeight, step: a.step, now: a.now }),
      reference,
      referenceWeight,
      referencePlace: setupPlace(reference, a.machines, a.gymNames, exercise),
      lastBest: last && nowMs - new Date(last.date).getTime() <= OWN_HISTORY_DAYS * DAY ? last.value : null,
      referenceLevel: ref?.value ?? null,
      newSetup: !last && !!ref,
      chain: thereWeight ? { from: named ? label(thereKey!) : a.gymNames[thereKey!.slice(2)]!, weight: thereWeight, same: { gymMachineId: named, usualRatio: !named } } : null,
      ratios: r,
    });
  }
  return { setupOf, currentSetupOf, elsewhereOf, items, gymId };
}

/**
 * Stats mix every machine: for an item on a setup without own previous sets they are not used for "Ostatnio" or the
 * pre-filled set. A "sure" hint gives the weight instead (reps stay); otherwise there is nothing (undefined).
 */
export function statsForDefaults<S extends { lastWeight: string; lastReps: number }>(stats: S | undefined, previousSets: unknown[] | undefined, view: ItemMachineView | undefined): S | undefined {
  if (!view || previousSets?.length) return stats;
  return view.hint?.kind === "sure" && stats ? { ...stats, lastWeight: String(view.hint.weight) } : undefined;
}

/** One card of the exercise's "Maszyny" tab (#304). */
export interface MachineCard {
  key: SetupKey;
  /** "<machine> · <gym>". */
  label: string;
  status: RatioStatus;
  /** Converts a value here to the reference; null when unknown. */
  factor: number | null;
  /** How far off the factor may be (0.07 = ±7 %); null when nothing was measured. */
  margin: number | null;
  /** Completed sessions of the exercise on this setup. */
  sessions: number;
  /** Sets of the newest session here, only the items on this setup ("Ostatnio"): "15 kg × 10, 17,5 kg × 8". */
  last: string;
  /** Best estimated 1RM here. */
  best: number;
  /** Non-reference with a factor: the reference's last top weight and its equivalent here, rounded to the step. */
  equivalence: { reference: number; here: number } | null;
}

type StatsWorkout = Parameters<typeof ratioSessions>[0][number];

/**
 * The exercise's machines (Task 9): null unless it is a machine-type exercise whose completed sessions span 2+ setups.
 * Priors come from every other machine-type exercise with a session on one of this exercise's named machines. Cards:
 * the reference first, then by sessions. `sessions`/`ratios` convert the Trend (convertSeries).
 */
export function exerciseMachines(a: {
  exerciseId: string;
  equipmentOf: (exerciseId: string) => string | null | undefined;
  /** Its name tells which equipment it is done on (`stationOf`). */
  name?: string;
  workouts: StatsWorkout[];
  machines: ReadonlyArray<MachineRow>;
  gymNames: Record<string, string>;
  defaultGymId: string | null;
  step: number;
  now: string;
  /** Unit of the texts and of the step a weight is rounded to (ADR 086). */
  unit?: WeightUnit;
}) {
  const unit = a.unit ?? "kg";
  const step = adviceStep(a.step, unit);
  if (!isMachineExercise(a.equipmentOf(a.exerciseId))) return null;
  const machineGym = Object.fromEntries(a.machines.map((m) => [m.id, m.gymId]));
  const exercise = { id: a.exerciseId, name: a.name, equipment: a.equipmentOf(a.exerciseId) };
  const home = homeGymId(a.defaultGymId, a.workouts);
  const sessions = ratioSessions(a.workouts, a.exerciseId, home, machineGym);
  const own = machineRatios(sessions, a.now);
  // Every session "same as usual": nothing to compare against, one line as it is.
  if (own.reference === null) return null;
  if (new Set(sessions.map((s) => effectiveSetup(s.setup, s.usualRatio, own))).size < 2) return null;

  const machineKeys = new Set(sessions.map((s) => s.setup).filter((k) => k.startsWith("m:")));
  const others = new Set(
    a.workouts
      .filter((w) => w.status === "COMPLETED")
      .flatMap((w) => w.items)
      .filter((i) => i.exerciseId !== a.exerciseId && i.gymMachineId && machineKeys.has(`m:${i.gymMachineId}`) && isMachineExercise(a.equipmentOf(i.exerciseId)))
      .map((i) => i.exerciseId),
  );
  const byExercise: Record<string, RatioResult> = { [a.exerciseId]: own };
  for (const id of others) byExercise[id] = machineRatios(ratioSessions(a.workouts, id, home, machineGym), a.now);
  const ratios = withMachinePriors(byExercise)[a.exerciseId]!;
  const reference = own.reference;

  // The exercise can be in one workout twice on two setups: a card reads only the items on its own setup.
  const itemsOn = (workoutId: string, matches: (w: StatsWorkout, i: StatsWorkout["items"][number]) => boolean) => {
    const w = a.workouts.find((x) => x.id === workoutId);
    if (!w) return [];
    const items = w.items.filter((i) => i.exerciseId === a.exerciseId && workSets(i.sets).length > 0 && matches(w, i));
    return items.sort((x, y) => (x.orderInWorkout ?? 0) - (y.orderInWorkout ?? 0)).flatMap((i) => workSets(i.sets).sort((x, y) => (x.setNumber ?? 0) - (y.setNumber ?? 0)));
  };
  const rawKey = (w: StatsWorkout, i: StatsWorkout["items"][number]) => setupKey(i, w.gymId, home, machineGym);
  const newestRef = [...sessions].reverse().find((s) => effectiveSetup(s.setup, s.usualRatio, ratios) === reference);
  const refSets = newestRef ? itemsOn(newestRef.workoutId, (w, i) => effectiveSetup(rawKey(w, i), i.usualRatio === true, ratios) === reference) : [];
  const topWeight = refSets.length > 0 ? Math.max(...refSets.map((s) => Number(s.weight))) : null;
  const keys = [...new Set(sessions.map((s) => s.setup))];
  const cards: MachineCard[] = keys.map((key) => {
    const here = sessions.filter((s) => s.setup === key);
    const ratio = ratios.setups[key];
    const factor = key === reference ? 1 : (ratio?.factor ?? null);
    const convertible = key !== reference && ratio?.status !== "usual" && factor !== null && topWeight !== null;
    return {
      key,
      label: setupLabel(key, a.machines, a.gymNames, exercise),
      status: key === reference ? "reference" : (ratio?.status ?? "unknown"),
      factor,
      margin: key === reference ? null : (ratio?.margin ?? null),
      sessions: here.length,
      last: itemsOn(here[here.length - 1]!.workoutId, (w, i) => rawKey(w, i) === key)
        .map((s) => `${weightText(s.weight, unit)} × ${s.repetitions}`)
        .join(", "),
      best: Math.max(0, ...here.map((s) => s.value)),
      equivalence: convertible ? { reference: topWeight, here: Number((Math.round(topWeight / factor / step) * step).toFixed(2)) } : null,
    };
  });
  cards.sort((x, y) => Number(y.key === reference) - Number(x.key === reference) || y.sessions - x.sessions);
  return { sessions, ratios, cards, referenceLabel: setupLabel(reference, a.machines, a.gymNames, exercise), referencePlace: setupPlace(reference, a.machines, a.gymNames, exercise) };
}
