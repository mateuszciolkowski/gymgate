import type { LoggedSet } from "./progression";
import { moreText, sessionText, type ProgressTip } from "./progressTip";
import type { ReadyValues } from "./readySet";
import { settableWeight, weightText, type WeightUnit } from "./weightUnit";

/**
 * What a coach asks for at the trainee's next workout with an exercise (ADR 177): a weight, repetitions, own words, any of them.
 * The other client has the same module (`frontend/src/utils/coachTip.ts`, `mobile/src/domain/coachTip.ts`); both are checked by `shared/parity/coachTip.json`.
 */
export interface CoachTip {
  /** Kilograms. */
  weight: number | null;
  reps: number | null;
  note: string | null;
  /** When the coach sent it. */
  at: string;
}
export type CoachTips = Record<string, CoachTip>;

interface DoneWorkout {
  status: string;
  createdAt: string;
  items: readonly { exerciseId: string; sets: readonly { warmUp?: boolean | null }[] }[];
}

/**
 * The messages still waiting: one is used by the first finished workout, started after it came, that has a working set of the exercise.
 * Told from the workouts and never written, so it works offline and a reopened or deleted workout brings the message back.
 */
export function waitingTips(tips: CoachTips | null | undefined, workouts: readonly DoneWorkout[]): CoachTips {
  const used = (id: string, at: number) =>
    workouts.some((w) => w.status === "COMPLETED" && Date.parse(w.createdAt) > at && w.items.some((i) => i.exerciseId === id && i.sets.some((s) => !s.warmUp)));
  return Object.fromEntries(Object.entries(tips ?? {}).filter(([id, tip]) => !used(id, Date.parse(tip.at))));
}

/** Whether the coach says how much to do; then the assistant is silent at this exercise. */
export const suggestsSet = (tip: CoachTip | undefined): boolean => !!tip && (tip.weight !== null || tip.reps !== null);

/** The hint settings with the exercises the coach decides about turned off. */
export const coachFirst = <S extends { muted: readonly string[] }>(settings: S, tips: CoachTips): S => ({
  ...settings,
  muted: [...settings.muted, ...Object.keys(tips).filter((id) => suggestsSet(tips[id]))],
});

/** "62,5 kg × 8", "62,5 kg" or "10 powt."; hard spaces, so it never breaks between two lines. */
export function suggestionText({ weight, reps }: Pick<CoachTip, "weight" | "reps">, unit: WeightUnit): string {
  const load = weight === null ? null : weightText(weight, unit);
  return (load && reps !== null ? `${load} × ${reps}` : (load ?? `${reps} powt.`)).replace(/ /g, "\u00a0");
}

/**
 * The coach's suggestion at the next set, in the words of the assistant's own (`progressTip`): "Spróbuj +2,5 kg", also when it is less than the last time. What the coach left
 * out comes from `last`. There is no button when that is not known, then the line says it, or when "Powtórz" already is the same.
 * `lastSession` only before the first set. Null without a suggested weight or repetitions.
 */
export function coachSetTip(tip: CoachTip | undefined, last: ReadyValues | null, unit: WeightUnit, stepKg: number, lastSession: LoggedSet[] | null): ProgressTip | null {
  if (!tip || !suggestsSet(tip)) return null;
  const weight = (tip.weight === null ? null : settableWeight(String(tip.weight), unit, stepKg)) ?? last?.weight;
  const reps = tip.reps === null ? last?.reps : String(tip.reps);
  const line = lastSession?.length ? `Ostatnio ${sessionText(lastSession, unit, stepKg)}` : null;
  if (weight === undefined || reps === undefined) return { line: `Spróbuj ${suggestionText({ weight: weight === undefined ? null : Number(weight), reps: tip.reps }, unit)}`, second: null };
  const values = { weight, reps };
  if (!last) return { line, second: { label: "Spróbuj", more: null, values } };
  const same = Math.abs(Number(weight) - Number(last.weight)) < 0.01 && Number(reps) === Number(last.reps);
  return { line, second: same ? null : { label: "Spróbuj", more: moreText(values, last, unit), values } };
}

const MAX_KG = 9999.99;
const MAX_REPS = 1000;
export const MAX_NOTE = 500;

/** The coach's form as it is sent: an empty field is left to the trainee. Null when a number is wrong. */
export function parseTip(weight: string, reps: string, note: string): Omit<CoachTip, "at"> | null {
  const kg = weight.trim() === "" ? null : Number(weight.trim().replace(",", "."));
  const count = reps.trim() === "" ? null : Number(reps.trim());
  if (kg !== null && !(kg > 0 && kg <= MAX_KG)) return null;
  if (count !== null && !(Number.isInteger(count) && count >= 1 && count <= MAX_REPS)) return null;
  return { weight: kg === null ? null : Number(kg.toFixed(2)), reps: count, note: note.trim() || null };
}
