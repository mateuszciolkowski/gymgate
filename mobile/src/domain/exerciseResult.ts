/**
 * The result on the right of a row on Ćwiczenia (ADR 078). Same module as `frontend/src/utils/exerciseResult.ts`;
 * fixture `shared/parity/exerciseResult.json`.
 */
import { formatNumber } from "./numberFormat";

interface ResultStats {
  lastWeight: string | number;
  lastReps: number;
  maxWeight: string | number;
  maxWeightReps: number;
}

export function exerciseResult(s: ResultStats): { last: string; record: string | null; isRecord: boolean } {
  const [last, max] = [Number(s.lastWeight), Number(s.maxWeight)];
  return {
    last: last > 0 ? `${formatNumber(s.lastWeight)} kg × ${s.lastReps}` : `${s.lastReps} powt.`,
    record: max > 0 ? `rekord ${formatNumber(s.maxWeight)} kg` : null,
    isRecord: max > 0 && last >= max && s.lastReps >= s.maxWeightReps,
  };
}
