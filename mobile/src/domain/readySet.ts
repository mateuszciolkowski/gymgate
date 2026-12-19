import { suggestedSet, type ProgressionAdvice, type ProgressionRange } from "./progression";
import { formatNumber } from "./numberFormat";

/**
 * The "ready set" of an exercise card (#333): the next set the app proposes, saved with one tap.
 * The PWA has the same module in `frontend/src/utils/readySet.ts`; both are checked by `shared/parity/readySet.json`.
 */
export type ReadyWhy = "weight" | "reps" | "set" | "machine" | null;

export interface ReadyValues {
  weight: string;
  reps: string;
}

export interface ReadySet extends ReadyValues {
  why: ReadyWhy;
  /** Weight advice only: kg above the top weight of the previous session. */
  delta: string | null;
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

const firstReps = (i: ReadySetInput): number => i.previousSet?.repetitions ?? i.stats?.lastReps ?? i.machine?.reps ?? 1;

/** The next set to propose, or null when nothing is known (or the user will pick the weight on a new machine). */
export function readySet(i: ReadySetInput): ReadySet | null {
  const first = i.sets.length === 0;
  const m = i.machine;
  if (first && m) {
    if (m.decision === "pending" || m.decision === "self") return null;
    if (m.decision === "convert" && m.weight !== null) return { weight: formatWeight(m.weight), reps: String(firstReps(i)), why: "machine", delta: null };
  }
  const suggestion = i.advice && i.lastSession?.length && i.progression ? suggestedSet(i.advice, i.lastSession, i.nextSetNumber, i.progression) : null;
  const values = suggestion ? { weight: suggestion.weight, reps: String(suggestion.reps) } : lastValues(i);
  if (!values) return null;
  const prev = i.previousSet;
  const differs = !prev || Number(prev.weight) !== Number(values.weight) || prev.repetitions !== Number(values.reps);
  let why: ReadyWhy = null;
  let delta: string | null = null;
  if (differs && i.advice) {
    if (suggestion && i.advice.kind === "weight") {
      why = "weight";
      delta = formatWeight(Number(values.weight) - Math.max(0, ...(i.lastSession ?? []).map((s) => Number(s.weight))));
    } else if (suggestion && i.advice.kind === "reps") why = "reps";
    else if (i.advice.kind === "set" && i.nextSetNumber === i.advice.sets) why = "set";
  }
  return { ...values, why, delta };
}

/** Values the editor opens with: the ready set; on a new machine the reps with an empty weight; else the last values (0 kg × 1 when unknown). */
export function editorValues(i: ReadySetInput): ReadyValues {
  const ready = readySet(i);
  if (ready) return { weight: ready.weight, reps: ready.reps };
  if (i.sets.length === 0 && i.machine && (i.machine.decision === "self" || i.machine.decision === "pending")) return { weight: "", reps: String(firstReps(i)) };
  return lastValues(i) ?? { weight: "0", reps: "1" };
}

/** The one small line under the ready row; null when there is nothing to explain. */
export function whyLine(set: ReadySet, machine: { referenceWeight: number | null; referenceLabel: string }): string | null {
  switch (set.why) {
    case "weight":
      return `↗ +${formatNumber(set.delta ?? 0)} kg, bo ostatnio każda seria doszła do góry zakresu`;
    case "reps":
      return "↗ +1 powt., bo ostatnie dwa treningi dały podobny wynik";
    case "set":
      return "↗ Dodatkowa seria, bo wynik stoi od trzech treningów";
    case "machine":
      return `Przeliczone z ${formatNumber(machine.referenceWeight ?? 0)} kg (${machine.referenceLabel})`;
    default:
      return null;
  }
}
