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

/** Plates of one side to read, heaviest first; three or more of one plate are one with a count. */
function plateStack(plates: readonly number[]): string[] {
  return [...new Set(plates)].flatMap((p) => {
    const count = plates.filter((x) => x === p).length;
    return count > 2 ? [`${count} × ${formatNumber(p)}`] : Array<string>(count).fill(formatNumber(p));
  });
}

/** What to put on each side: "20 + 10 + 2,5" and the line under it. */
export function platesLabel(weight: number, bar: number): { title: string; note: string | null } {
  const load = platesPerSide(weight, bar);
  if (!load) return { title: "Sam gryf waży więcej", note: null };
  const missing = load.left ? `brakuje ${formatNumber(load.left * 2)} kg` : null;
  if (!load.plates.length) return { title: "Sam gryf", note: missing };
  return { title: plateStack(load.plates).join(" + "), note: ["kg na każdą stronę", missing].filter(Boolean).join(", ") };
}

/** The barbell is drawn in a box of this size, its middle at `BARBELL.width / 2` (ADR 171). */
export const BARBELL = { width: 320, height: 84, grip: 66, room: 74 };
const DRAWN: Record<number, { w: number; h: number }> = {
  20: { w: 15, h: 80 }, 15: { w: 13, h: 68 }, 10: { w: 11, h: 56 }, 5: { w: 9, h: 44 }, 2.5: { w: 8, h: 34 }, 1.25: { w: 7, h: 26 },
};

/** Plates of the right side: `x` from the middle of the bar; a full bar gets thinner plates instead of running out of the box. */
export function drawnPlates(plates: readonly number[]): { x: number; w: number; h: number }[] {
  const gap = 2;
  const full = plates.reduce((sum, p) => sum + DRAWN[p]!.w + gap, 0);
  const scale = Math.min(1, BARBELL.room / full);
  let x = BARBELL.grip + 6;
  return plates.map((p) => {
    const { w, h } = DRAWN[p]!;
    const plate = { x, w: w * scale, h };
    x += (w + gap) * scale;
    return plate;
  });
}
