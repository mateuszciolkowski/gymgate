/**
 * Results per gym (issues #304, #335, #351; ADR 040). Same rules as frontend/src/utils/gymResults.ts (parity fixture
 * shared/parity/gymResults.json). The gym of an item is its machine's gym, else the workout's gym, else the home gym
 * (the same rule as the machine setups of ADR 035), else "none". Only COMPLETED workouts count.
 */
import { repSets, workSets } from "./timedSets";
import { weightText, type WeightUnit } from "./weightUnit";

export const NO_GYM = "none";

interface WorkoutLike {
  id: string;
  status: string;
  workoutDate: string;
  createdAt?: string;
  gymId?: string | null;
  items: Array<{
    exerciseId: string;
    gymMachineId?: string | null;
    orderInWorkout?: number;
    sets: Array<{ weight: string | number; repetitions: number; setNumber?: number; durationSeconds?: number | null; warmUp?: boolean | null }>;
  }>;
}

const time = (iso: string | undefined) => (iso ? new Date(iso).getTime() : 0);
const newestFirst = <W extends WorkoutLike>(workouts: W[]): W[] =>
  workouts
    .filter((w) => w.status === "COMPLETED")
    .sort((a, b) => time(b.workoutDate) - time(a.workoutDate) || time(b.createdAt) - time(a.createdAt) || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));

/** Gym of an item: the machine's gym (a deleted machine counts for nothing), else the workout's, else the home gym, else "none". */
export function itemGym(item: { gymMachineId?: string | null }, workoutGymId: string | null | undefined, home: string | null, machineGym: Record<string, string>): string {
  if (item.gymMachineId && machineGym[item.gymMachineId]) return machineGym[item.gymMachineId]!;
  return workoutGymId ?? home ?? NO_GYM;
}

/** Gyms where the exercise has a completed session with sets, the one of the newest session first. */
export function exerciseGyms(workouts: WorkoutLike[], exerciseId: string, home: string | null, machineGym: Record<string, string>): string[] {
  const gyms: string[] = [];
  for (const w of newestFirst([...workouts])) {
    for (const i of w.items) {
      if (i.exerciseId !== exerciseId || workSets(i.sets).length === 0) continue;
      const gym = itemGym(i, w.gymId, home, machineGym);
      if (!gyms.includes(gym)) gyms.push(gym);
    }
  }
  return gyms;
}

/**
 * The workouts with the exercise's items at other gyms removed, so every per-exercise function (chart, records,
 * history) sees only the sessions at `gym`. Items of other exercises stay; `gym` null = no filter.
 */
export function workoutsAtGym<W extends WorkoutLike>(workouts: W[], exerciseId: string, gym: string | null, home: string | null, machineGym: Record<string, string>): W[] {
  if (gym === null) return workouts;
  return workouts.map((w) => ({ ...w, items: w.items.filter((i) => i.exerciseId !== exerciseId || itemGym(i, w.gymId, home, machineGym) === gym) }));
}

export interface GymSetResult {
  weight: number;
  reps: number;
  date: string;
}

export interface GymSetupResult {
  exerciseId: string;
  gym: string;
  /** "m:<machineId>" for a machine-type exercise on a named machine, else "g:<gym>". */
  setup: string;
  machineId: string | null;
  sessions: number;
  /** Heaviest set of the newest session here (the app's "Ostatnio"). */
  last: GymSetResult;
  /** Heaviest set here, more reps on a tie, the earliest on a full tie. */
  best: GymSetResult;
}

/**
 * Per exercise and setup, with the gym of the setup: last and best set. A machine-type exercise is split by named
 * machine (a gym can have "Wyciąg 1" and "Wyciąg 2"), any other exercise by gym only. Newest first (last date, then
 * exercise id, then setup).
 */
export function gymSetupResults(workouts: WorkoutLike[], home: string | null, machineGym: Record<string, string>, isMachine: (exerciseId: string) => boolean): GymSetupResult[] {
  const acc = new Map<string, GymSetupResult>();
  for (const w of newestFirst([...workouts]).reverse()) {
    const groups = new Map<string, { exerciseId: string; gym: string; setup: string; machineId: string | null; sets: WorkoutLike["items"][number]["sets"] }>();
    for (const item of [...w.items].sort((a, b) => (a.orderInWorkout ?? 0) - (b.orderInWorkout ?? 0))) {
      const counted = repSets(item.sets); // weights: a timed set has no place here (ADR 128)
      if (counted.length === 0) continue;
      const gym = itemGym(item, w.gymId, home, machineGym);
      const machineId = isMachine(item.exerciseId) && item.gymMachineId && machineGym[item.gymMachineId] ? item.gymMachineId : null;
      const setup = machineId ? `m:${machineId}` : `g:${gym}`;
      const key = `${item.exerciseId}|${setup}`;
      const group = groups.get(key) ?? { exerciseId: item.exerciseId, gym, setup, machineId, sets: [] };
      group.sets = [...group.sets, ...counted.sort((a, b) => (a.setNumber ?? 0) - (b.setNumber ?? 0))];
      groups.set(key, group);
    }
    for (const g of groups.values()) {
      const top = g.sets.reduce((best, s) => (Number(s.weight) > Number(best.weight) ? s : best));
      const last: GymSetResult = { weight: Number(top.weight), reps: top.repetitions, date: w.workoutDate };
      let best: GymSetResult | null = null;
      for (const s of g.sets) {
        const weight = Number(s.weight);
        if (!best || weight > best.weight || (weight === best.weight && s.repetitions > best.reps)) best = { weight, reps: s.repetitions, date: w.workoutDate };
      }
      const key = `${g.exerciseId}|${g.setup}`;
      const prev = acc.get(key);
      const prevBest = prev?.best;
      const better = !prevBest || best!.weight > prevBest.weight || (best!.weight === prevBest.weight && best!.reps > prevBest.reps);
      acc.set(key, { exerciseId: g.exerciseId, gym: g.gym, setup: g.setup, machineId: g.machineId, sessions: (prev?.sessions ?? 0) + 1, last, best: better ? best! : prevBest! });
    }
  }
  return [...acc.values()].sort((a, b) => time(b.last.date) - time(a.last.date) || (a.exerciseId < b.exerciseId ? -1 : a.exerciseId > b.exerciseId ? 1 : 0) || (a.setup < b.setup ? -1 : a.setup > b.setup ? 1 : 0));
}

/** Gyms that have results, the one with the newest session first (a tie goes to the smaller key). */
export function resultGyms(results: GymSetupResult[]): string[] {
  const newest = new Map<string, number>();
  for (const r of results) newest.set(r.gym, Math.max(newest.get(r.gym) ?? 0, time(r.last.date)));
  return [...newest.keys()].sort((a, b) => newest.get(b)! - newest.get(a)! || (a < b ? -1 : a > b ? 1 : 0));
}

/** "50 kg × 8", or "8 powt." for a set without added weight (bodyweight exercise). */
export function gymSetText(set: { weight: number; reps: number }, unit: WeightUnit): string {
  return set.weight > 0 ? `${weightText(set.weight, unit)} × ${set.reps}` : `${set.reps} powt.`;
}

/** Name of a gym key for the screens: the gym's name, "Bez siłowni" for none, "Inna siłownia" for one that is gone. */
export function gymLabel(gym: string, names: Record<string, string>): string {
  return gym === NO_GYM ? "Bez siłowni" : (names[gym] ?? "Inna siłownia");
}
