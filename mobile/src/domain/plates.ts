import { formatNumber } from "./numberFormat";

/** Plates for each side of a barbell (#588, ADR 153). The same on both clients, checked by `shared/parity/plates.json`. */
export const PLATES_STORAGE_KEY = "gymgate-plates";
/** The bar of one exercise, kept on the device. */
export const barKey = (exerciseId: string): string => `barWeight:${exerciseId}`;
export const BARS = [7.5, 10, 15, 20, 25] as const;
const PLATES = [20, 15, 10, 5, 2.5, 1.25];

/** The database knows only "free weight", so the name says whether it is a barbell with plates on both ends. */
export function isBarbell(exercise: { name: string; equipment?: string | null }): boolean {
  if (exercise.equipment && exercise.equipment !== "FREE_WEIGHT") return false;
  const name = exercise.name.toLowerCase();
  return /sztang|gryf|martwy ciąg/.test(name) && !/hantl|kettl|maszyn|smith|suwnic|t-bar|wyciąg|jednonóż/.test(name);
}

/** The chosen bar, else 10 kg for a curved one and 20 kg for the rest. */
export function barOf(exerciseName: string, stored: string | null): number {
  const chosen = Number(stored);
  if (BARS.some((b) => b === chosen)) return chosen;
  return /łaman/.test(exerciseName.toLowerCase()) ? 10 : 20;
}

export interface PlateLoad {
  /** Heaviest first. */
  plates: number[];
  /** Kilograms of one side that no plate can make. */
  left: number;
}

/** Null when the bar alone is heavier than the set. */
export function platesPerSide(weight: number, bar: number): PlateLoad | null {
  if (weight < bar) return null;
  let left = (weight - bar) / 2;
  const plates: number[] = [];
  for (const plate of PLATES) {
    while (left >= plate - 0.001) {
      plates.push(plate);
      left -= plate;
    }
  }
  return { plates, left: Math.max(0, Math.round(left * 1000) / 1000) };
}

/** Plates of one side as they are drawn, heaviest first; three or more of one plate are one with a count. */
export function plateStack(plates: readonly number[]): string[] {
  return [...new Set(plates)].flatMap((p) => {
    const count = plates.filter((x) => x === p).length;
    return count > 2 ? [`${count} × ${formatNumber(p)}`] : Array<string>(count).fill(formatNumber(p));
  });
}

/** "Na stronę: 20 + 10 + 2,5 kg". */
export function platesText(weight: number, bar: number): string {
  const load = platesPerSide(weight, bar);
  if (!load) return "Sam gryf waży więcej";
  if (!load.plates.length) return load.left ? `Sam gryf, brakuje ${formatNumber(load.left * 2)} kg` : "Sam gryf, bez talerzy";
  const side = `Na stronę: ${plateStack(load.plates).join(" + ")} kg`;
  return load.left ? `${side}, brakuje ${formatNumber(load.left * 2)} kg` : side;
}
