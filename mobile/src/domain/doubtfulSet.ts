import { formatNumber } from "./numberFormat";
import { weightText, type WeightUnit } from "./weightUnit";

/**
 * A result that looks mistyped: 600 kg instead of 60, 80 repetitions instead of 8 (ADR 185). The set is saved all the same; the card only asks.
 * Identical in the PWA (`frontend/src/utils/doubtfulSet.ts`) and the app (`mobile/src/domain/doubtfulSet.ts`); fixture shared/parity/doubtfulSet.json.
 */
interface Result {
  weight: string | number;
  repetitions: number;
}

/** This many times the best recent result is hardly a good day; on a machine, which may be another one (ADR 169), only a slipped digit is. */
export const FAR = 1.5;
export const FAR_ON_MACHINE = 3;
/** Small numbers double easily: 2,5 to 5 kg, 4 to 8 repetitions. */
const LEAST_KG = 10;
const LEAST_REPS = 10;
/** Much lighter sets are a warm-up or a last light set, where many repetitions are usual. */
const LIGHT = 0.8;

const topKg = (sets: readonly Result[]) => Math.max(...sets.map((s) => Number(s.weight)));
const topReps = (sets: readonly Result[]) => Math.max(...sets.map((s) => s.repetitions));
const above = (value: number, usual: number, far: number, least: number) => value > far * usual && value - usual >= least;

/** What is far above `usual`, the best of the recent sets; null when nothing is, or nothing is known. */
export function farAbove(set: Result, usual: readonly Result[], far = FAR): "weight" | "reps" | null {
  if (usual.length === 0) return null;
  const kg = topKg(usual);
  const weight = Number(set.weight);
  // A first added load (0 kg so far) says nothing about a mistake.
  if (kg > 0 && above(weight, kg, far, LEAST_KG)) return "weight";
  return weight >= LIGHT * kg && above(set.repetitions, topReps(usual), far, LEAST_REPS) ? "reps" : null;
}

/** Sessions (newest first) without the sets far above both the session before and the one after: a mistake nobody corrected. */
export function withoutMistakes<S extends Result>(sessions: S[][]): S[][] {
  return sessions
    .map((sets, i) => {
      const [after, before] = [sessions[i - 1], sessions[i + 1]];
      return after && before ? sets.filter((s) => !(farAbove(s, after) && farAbove(s, before))) : sets;
    })
    .filter((sets) => sets.length > 0);
}

/**
 * The quiet question under each of `sets` (this workout, without warm-ups and timed sets), null where there is none. `sessions`: earlier ones, newest
 * first. A second set like it means it was no mistake.
 */
export function doubts(sets: readonly Result[], sessions: readonly Result[][], unit: WeightUnit, machine: boolean): (string | null)[] {
  const usual = withoutMistakes([...sessions]).flat();
  const last = sessions[0];
  if (!last || usual.length === 0) return sets.map(() => null);
  return sets.map((set, i) => {
    const what = farAbove(set, [...usual, ...sets.filter((_, j) => j !== i)], machine ? FAR_ON_MACHINE : FAR);
    if (!what) return null;
    return (what === "weight" ? `${weightText(set.weight, unit)}? Ostatnio ${weightText(topKg(last), unit)}.` : `${formatNumber(set.repetitions)} powt.? Ostatnio ${topReps(last)}.`).replace(/(\d) /g, "$1\u00a0");
  });
}
