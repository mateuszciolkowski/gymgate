// Identical in the PWA (frontend/src/utils/workoutLine.ts); fixture shared/parity/workoutLine.json.
import { formatNumber } from "./numberFormat";
import { setsWord } from "./formatters";

interface LineInput {
  /** Main body parts, already joined ("Plecy, Biceps"). */
  parts: string;
  sets: readonly { weight: string | number; repetitions: number }[];
  /** Planned working sets (#304). */
  target: number;
  open: boolean;
  /** The workout is in progress: an exercise without sets shows how many are planned. */
  planned: boolean;
}

/** The grey line under an exercise's name in a workout (ADR 079): what is done, or what is still to do. */
export function workoutLine({ parts, sets, target, open, planned }: LineInput): string {
  const n = sets.length;
  if (!open && n > 0 && n >= target) {
    const best = sets.reduce((a, b) => (Number(b.weight) - Number(a.weight) || b.repetitions - a.repetitions) > 0 ? b : a);
    const result = Number(best.weight) > 0 ? `${formatNumber(best.weight)} kg × ${best.repetitions}` : `${best.repetitions} powt.`;
    return `${n} ${setsWord(n)} · ${result}`;
  }
  const count = n > target ? `${n} ${setsWord(n)}` : !open && planned && n === 0 ? `${target} ${setsWord(target)}` : `${n} z ${target} serii`;
  return [parts, count].filter(Boolean).join(" · ");
}
