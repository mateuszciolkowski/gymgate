import { suggestedSet, type ProgressionAdvice, type ProgressionRange } from "./progression";

/**
 * The set choices of an exercise card (#333, ADR 047): "Powtórz" and "Spróbuj" (ADR 101), each saved with one tap; nothing is pre-selected.
 * The PWA has the same module in `frontend/src/utils/readySet.ts`; both are checked by `shared/parity/readySet.json`.
 */
export interface ReadyValues {
  weight: string;
  reps: string;
}

export interface SetChoices {
  /** "Powtórz": the last values (or the converted weight after the machine dialog); null when nothing is known. */
  last: ReadyValues | null;
  /** "Spróbuj": the assistant's proposal, only when it differs from `last`. */
  suggested: ReadyValues | null;
}

/** What the user chose in the one-time machine dialog; "pending" while the dialog is still to be answered. */
export type MachineDecision = "convert" | "self" | "usual" | "pending";

interface LoggedSet {
  setNumber: number;
  weight: string;
  repetitions: number;
}

export interface ReadySetInput {
  /** Sets logged on the item, ascending. */
  sets: LoggedSet[];
  nextSetNumber: number;
  /** The same-numbered set of the previous session on this setup. */
  previousSet: { weight: string; repetitions: number } | null;
  /** Stats of the last completed workout, already restricted to what is valid on this machine. */
  stats: { lastWeight: string; lastReps: number } | null;
  /** Null when the assistant is off or has nothing to say. */
  advice: ProgressionAdvice | null;
  /** Newest earlier session of the exercise (the assistant's history). */
  lastSession: LoggedSet[] | null;
  progression: ProgressionRange | null;
  /** Machine item with a hint: the decision, the converted weight (hint.weight / hint.min) and the reps to keep. */
  machine: { decision: MachineDecision; weight: number | null; reps: number | null } | null;
}

const formatWeight = (kg: number) => String(Number(kg.toFixed(2)));

/** The last set of this item; else the same-numbered set of the previous session; else the stats; null when nothing is known. */
export function lastValues(i: ReadySetInput): ReadyValues | null {
  const last = i.sets[i.sets.length - 1];
  if (last) return { weight: String(Math.max(Number(last.weight), 0)), reps: String(last.repetitions) };
  if (i.previousSet) return { weight: i.previousSet.weight, reps: String(i.previousSet.repetitions) };
  if (i.stats) return { weight: i.stats.lastWeight, reps: String(i.stats.lastReps) };
  return null;
}

const firstReps = (i: ReadySetInput): number => i.previousSet?.repetitions ?? i.stats?.lastReps ?? i.machine?.reps ?? i.progression?.repMin ?? 1;

/** The two ready-made choices for the next set; both null when nothing is known (or the user will pick the weight on a new machine). */
export function setChoices(i: ReadySetInput): SetChoices {
  const first = i.sets.length === 0;
  const m = i.machine;
  if (first && m) {
    if (m.decision === "pending" || m.decision === "self") return { last: null, suggested: null };
    if (m.decision === "convert" && m.weight !== null) return { last: { weight: formatWeight(m.weight), reps: String(firstReps(i)) }, suggested: null };
  }
  const last = lastValues(i);
  const suggestion = i.advice && i.lastSession?.length && i.progression ? suggestedSet(i.advice, i.lastSession, i.nextSetNumber, i.progression) : null;
  const suggested = suggestion ? { weight: suggestion.weight, reps: String(suggestion.reps) } : null;
  const same = !!suggested && !!last && Number(suggested.weight) === Number(last.weight) && Number(suggested.reps) === Number(last.reps);
  return { last, suggested: same ? null : suggested };
}

/** Values "Wpisz inny wynik" opens the editor with: the last values, so they can be saved as they are (ADR 087); an empty weight after "Wpiszę inny ciężar" and when nothing is known (ADR 091), with the reps at the bottom of the exercise's range (ADR 114). */
export function editorValues(i: ReadySetInput): ReadyValues {
  const first = i.sets.length === 0;
  if (first && i.machine && (i.machine.decision === "self" || i.machine.decision === "pending")) return { weight: "", reps: String(firstReps(i)) };
  return setChoices(i).last ?? { weight: "", reps: String(firstReps(i)) };
}
