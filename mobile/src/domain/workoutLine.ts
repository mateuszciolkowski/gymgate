// Identical in the PWA (frontend/src/utils/workoutLine.ts); fixture shared/parity/workoutLine.json.
import { setsWord } from "./formatters";
import { longestSet, mainSets, timeText, workSets } from "./timedSets";
import { weightText, type WeightUnit } from "./weightUnit";

interface LineInput {
  /** Main body parts, already joined ("Plecy, Biceps"). */
  parts: string;
  sets: readonly { weight: string | number; repetitions: number; durationSeconds?: number | null; warmUp?: boolean | null }[];
  /** Planned working sets (#304). */
  target: number;
  open: boolean;
  /** The rep range, on the open exercise of a workout in progress; shown until the planned sets are done. */
  reps?: { repMin: number; repMax: number } | null;
  /** How this machine is measured (ADR 085). */
  unit?: WeightUnit;
}

/** The grey line under an exercise's name in a workout (ADR 080): what is done, or what is still to do. */
export function workoutLine({ parts, sets: all, target, open, reps, unit = "kg" }: LineInput): string {
  const sets = workSets(all);
  const n = sets.length;
  if (!open && n > 0 && n >= target) {
    const main = mainSets(sets);
    const time = longestSet(main);
    if (time) return `${n} ${setsWord(n)} · ${timeText(time, unit)}`;
    const best = main.reduce((a, b) => (Number(b.weight) - Number(a.weight) || b.repetitions - a.repetitions) > 0 ? b : a);
    const result = Number(best.weight) > 0 ? `${weightText(best.weight, unit)} × ${best.repetitions}` : `${best.repetitions} powt.`;
    return `${n} ${setsWord(n)} · ${result}`;
  }
  const count = n > target ? `${n} ${setsWord(n)}` : `${n} z ${target} serii`;
  const range = open && reps && n < target ? `${reps.repMin === reps.repMax ? reps.repMin : `${reps.repMin}-${reps.repMax}`} powt.` : "";
  return [parts, count, range].filter(Boolean).join(" · ");
}
