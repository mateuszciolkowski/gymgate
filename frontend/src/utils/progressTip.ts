import { suggestedSet, type LoggedSet, type ProgressionAdvice, type ProgressionRange } from "./progression";
import type { ReadyValues } from "./readySet";
import { settableWeight, weightText, type WeightUnit } from "./weightUnit";

/**
 * The assistant's box on an exercise card (ADR 097): before the first set what to add and why, after a set done as suggested one short line.
 * The other client has the same module (`frontend/src/utils/progressTip.ts`, `mobile/src/domain/progressTip.ts`); both are checked by `shared/parity/progressTip.json`.
 */
export interface ProgressTip {
  title: string;
  /** Null in the short version. */
  text: string | null;
}

export interface ProgressTipInput {
  /** Null when the assistant is off or has nothing to say. */
  advice: ProgressionAdvice | null;
  /** Newest earlier session of the exercise. */
  lastSession: LoggedSet[] | null;
  progression: ProgressionRange | null;
  /** Sets logged on the item, ascending. */
  sets: LoggedSet[];
  /** The "Sugerowane" button of the next set; without it the first set has no box. */
  suggested: ReadyValues | null;
  /** Planned sets, with the assistant's extra one. */
  limit: number;
  unit: WeightUnit;
  /** The user's weight step in kg. */
  stepKg: number;
}

const MORE: Record<number, string> = { 2: "dwie takie", 3: "trzy takie", 4: "cztery takie" };
const REPS: Record<number, string> = { 2: "powtórzenia", 3: "powtórzenia", 4: "powtórzenia" };
const reps = (n: number) => `${n}\u00a0${n === 1 ? "powtórzenie" : (REPS[n % 100 > 20 ? n % 10 : n] ?? "powtórzeń")}`;

export function progressTip({ advice, lastSession, progression, sets, suggested, limit, unit, stepKg }: ProgressTipInput): ProgressTip | null {
  if (!advice || !progression || !lastSession?.length) return null;
  // Hard spaces: "140 kg × 5" never breaks between two lines.
  const kg = (weight: string | number) => weightText(weight, unit).replace(" ", "\u00a0");
  /** "62,5 kg × 8"; without a load only the reps. */
  const values = (weight: string | number, n: number) => (Number(weight) > 0 ? `${kg(weight)}\u00a0×\u00a0${n}` : reps(n));
  const top = Math.max(...lastSession.map((s) => Number(s.weight)));
  const lastTop = settableWeight(String(top), unit, stepKg);

  if (sets.length === 0) {
    if (advice.kind === "set") return { title: "Dziś o serię więcej.", text: `Wynik stoi od trzech treningów. Zrób ${advice.sets} ${advice.sets >= 5 ? "serii" : "serie"} zamiast ${advice.sets - 1}.` };
    if (!suggested) return null;
    const goal = values(suggested.weight, Number(suggested.reps));
    if (advice.kind === "reps") return { title: "Dziś o jedno więcej.", text: `Dwa ostatnie treningi wyszły podobnie. Zamiast ${values(suggested.weight, Number(suggested.reps) - 1)} spróbuj ${goal}.` };
    const before = top > 0 ? `Ostatnio ${kg(lastTop)} weszło w każdej serii.` : "Ostatnio każda seria weszła bez obciążenia.";
    return { title: `Dziś ${kg(suggested.weight)}.`, text: `${before} Spróbuj ${goal}.` };
  }

  const left = limit - sets.length;
  if (left <= 0 || advice.kind === "set") return null;
  const goalOf = (n: number) => {
    const s = suggestedSet(advice, lastSession, n, progression)!;
    return { weight: Number(settableWeight(s.weight, unit, stepKg)), reps: s.reps };
  };
  // Decided by the numbers, not by the button: the same values typed by hand count, and it survives a reload.
  const done = sets.map((s, i) => {
    const goal = goalOf(i + 1);
    return Number(s.weight) >= goal.weight - 0.01 && s.repetitions >= goal.reps;
  });
  const last = sets[sets.length - 1]!;
  if (done[done.length - 1]) {
    const next = goalOf(sets.length + 1);
    if (left === 1) return { title: `Dobrze idzie. Ostatnia seria: ${values(next.weight, next.reps)}.`, text: null };
    return { title: `${values(last.weight, last.repetitions)} weszło. Jeszcze ${MORE[left] ?? `${left} takich`}.`, text: null };
  }
  // Tried the suggestion and it got too heavy; "Jak ostatnio" from the start stays without a comment.
  if (advice.kind === "weight" && top > 0 && done.includes(true)) return { title: `Dziś ciężej? Zostań przy ${kg(lastTop)}.`, text: null };
  return null;
}
