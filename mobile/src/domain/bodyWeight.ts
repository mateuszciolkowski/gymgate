/** Body weight log (ADR 038). Same rules as frontend/src/utils/bodyWeight.ts (parity fixture shared/parity/bodyWeight.json). */

export type BodyWeight = { date: string; kg: number };
export interface WeightOn {
  kg: number;
  /** Day of the entry used. */
  date: string;
  /** Whole days between that entry and the asked date. */
  gapDays: number;
  stale: boolean;
}

/** An entry further than this from the date is shown as not accurate. */
export const STALE_DAYS = 30;
export const MIN_KG = 20;
export const MAX_KG = 400;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const dayNumber = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / 86_400_000;

/** Stored log as served: drops malformed entries, keeps the last one per date, sorts by date. */
export function parseBodyWeights(raw: unknown): BodyWeight[] {
  if (!Array.isArray(raw)) return [];
  const byDate = new Map<string, number>();
  for (const e of raw) {
    if (e && typeof e.date === "string" && DAY.test(e.date) && typeof e.kg === "number" && Number.isFinite(e.kg)) byDate.set(e.date, e.kg);
  }
  return [...byDate].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([date, kg]) => ({ date, kg }));
}

/** One day's change, as the server merges it: kg sets the day, null removes it. */
export function applyBodyWeight(log: BodyWeight[], change: { date: string; kg: number | null }): BodyWeight[] {
  const rest = log.filter((e) => e.date !== change.date);
  return change.kg === null ? rest : parseBodyWeights([...rest, { date: change.date, kg: change.kg }]);
}

/** Weight for a day: the latest entry on or before it, else the earliest after it; null without entries. */
export function weightOn(log: BodyWeight[], date: string): WeightOn | null {
  if (log.length === 0) return null;
  const before = log.filter((e) => e.date <= date);
  const entry = before.length > 0 ? before[before.length - 1]! : log[0]!;
  const gapDays = Math.abs(Math.round(dayNumber(date) - dayNumber(entry.date)));
  return { kg: entry.kg, date: entry.date, gapDays, stale: gapDays > STALE_DAYS };
}

/** Typed weight: comma or dot, MIN_KG-MAX_KG, at most one decimal; null when invalid. */
export function parseBodyWeightInput(text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (!/^\d{1,3}(\.\d)?$/.test(t)) return null;
  const kg = Number(t);
  return kg >= MIN_KG && kg <= MAX_KG ? kg : null;
}

/** "Zapisywanie wagi" on the device (ADR 053): "1" on, "0" off; never set, on only when the account already has a logged weight. */
export const WEIGHT_TRACKING_STORAGE_KEY = "gymgate-weight-button";
export const parseWeightTracking = (raw: string | null, hasLog: boolean): boolean => raw === "1" || (raw !== "0" && hasLog);
