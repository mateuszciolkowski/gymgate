/**
 * The result on the right of a row on Ćwiczenia (ADR 078). Same module as `frontend/src/utils/exerciseResult.ts`;
 * fixture `shared/parity/exerciseResult.json`.
 */
import { weightText, type WeightUnit } from "./weightUnit";

interface ResultStats {
  lastWeight: string | number;
  lastReps: number;
  maxWeight: string | number;
  maxWeightReps: number;
}

export function exerciseResult(s: ResultStats, unit: WeightUnit = "kg"): { last: string; record: string | null; isRecord: boolean } {
  const [last, max] = [Number(s.lastWeight), Number(s.maxWeight)];
  return {
    last: last > 0 ? `${weightText(s.lastWeight, unit)} × ${s.lastReps}` : `${s.lastReps} powt.`,
    record: max > 0 ? `rekord ${weightText(s.maxWeight, unit)}` : null,
    isRecord: max > 0 && last >= max && s.lastReps >= s.maxWeightReps,
  };
}
