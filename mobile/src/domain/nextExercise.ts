// Identical in the PWA (frontend/src/utils/nextExercise.ts); fixture shared/parity/nextExercise.json.
import { exercisesWord, setsWord } from "./formatters";
import { supersetDisplayOrder } from "./superset";

export interface PlannedItem {
  key: string;
  /** Sets logged so far. */
  sets: number;
  /** Planned working sets (#304). */
  target: number;
  supersetGroup?: string | null;
}

const isDone = (i: PlannedItem): boolean => i.sets >= i.target;

/** Exercises with all planned sets: "3 z 8 ćwiczeń zrobione". */
export const doneCount = (items: readonly PlannedItem[]): number => items.filter(isDone).length;

/** How full each exercise's part of the progress bar is, 0 to 1, in display order (ADR 080). */
export const progressParts = (items: readonly PlannedItem[]): number[] =>
  supersetDisplayOrder(items).map((i) => (isDone(items[i]!) ? 1 : items[i]!.sets / items[i]!.target));

/**
 * The exercise that opens by itself (ADR 076): the first unfinished one after `after` in display order, wrapping round
 * to those left out earlier; from the start when `after` is null. Null when nothing is left.
 */
export function nextOpenItem(items: readonly PlannedItem[], after: string | null): string | null {
  const order = supersetDisplayOrder(items).map((i) => items[i]!);
  const from = order.findIndex((i) => i.key === after) + 1;
  return [...order.slice(from), ...order.slice(0, from)].find((i) => i.key !== after && !isDone(i))?.key ?? null;
}

/**
 * The exercise on the screen of a workout in progress (ADR 109): the chosen one, or when it is gone (deleted) the first
 * unfinished one, else the last. Null only for an empty workout.
 */
export function currentItem(items: readonly PlannedItem[], open: string | null): string | null {
  if (items.some((i) => i.key === open)) return open;
  return nextOpenItem(items, null) ?? items[supersetDisplayOrder(items).at(-1) ?? -1]?.key ?? null;
}

/** What shares one screen: a superset pair by its group, any other exercise by itself (ADR 109). */
export function screenOf(items: readonly PlannedItem[], key: string | null): string | null {
  return items.find((i) => i.key === key)?.supersetGroup ?? key;
}

/**
 * The exercise the "Kolejne z planu" banner stands under (ADR 090, 109): the one on the screen. Null puts the banner on
 * top: every exercise of the workout is done, so the next one is what to do.
 */
export function bannerAfter(items: readonly PlannedItem[], open: string | null): string | null {
  return items.every(isDone) ? null : currentItem(items, open);
}

/**
 * What is still to do, asked about before "Zakończ trening" of a workout from a plan (ADR 089); null when nothing is.
 * `notAdded`: plan exercises neither in the workout nor skipped. An exercise with a set counts its missing sets.
 */
export function finishQuestion(items: readonly PlannedItem[], notAdded: number): string | null {
  const exercises = notAdded + items.filter((i) => i.sets === 0 && !isDone(i)).length;
  const sets = items.filter((i) => i.sets > 0).reduce((sum, i) => sum + Math.max(0, i.target - i.sets), 0);
  const left = [exercises > 0 && `${exercises} ${exercisesWord(exercises)}`, sets > 0 && `${sets} ${setsWord(sets)}`].filter(Boolean);
  return left.length > 0 ? `Do końca planu: ${left.join(" i ")}.` : null;
}
