import { formatNumber } from "./numberFormat";
import { firstWorkingSet, suggestedSet, type LoggedSet, type ProgressionAdvice, type ProgressionRange } from "./progression";
import type { ReadyValues } from "./readySet";
import { adviceStep, fromKg, settableWeight, weightText, type WeightUnit } from "./weightUnit";

/**
 * What the assistant adds to the choice of the next set (ADR 101): one plain line under "Seria 2 z 3" and the button next to "Powtórz".
 * The other client has the same module (`frontend/src/utils/progressTip.ts`, `mobile/src/domain/progressTip.ts`); both are checked by `shared/parity/progressTip.json`.
 */
export interface ProgressTip {
  line: string | null;
  /** "Spróbuj" with how much more it is, or "Lżej" after a suggested weight got too heavy or when the assistant starts lighter; "Od trenera" is the coach's (`coachTip`). */
  second: { label: "Spróbuj" | "Lżej" | "Od trenera"; more: string | null; values: ReadyValues } | null;
}

export interface ProgressTipInput {
  /** Null when the assistant is off or has nothing to say. */
  advice: ProgressionAdvice | null;
  /** Newest earlier session of the exercise. */
  lastSession: LoggedSet[] | null;
  progression: ProgressionRange | null;
  /** Sets logged on the item, ascending. */
  sets: LoggedSet[];
  /** The values of "Powtórz". */
  last: ReadyValues | null;
  /** The assistant's proposal for the next set, null when it equals `last`. */
  suggested: ReadyValues | null;
  /** Planned sets, with the assistant's extra one. */
  limit: number;
  unit: WeightUnit;
  /** The user's weight step in kg. */
  stepKg: number;
}

const NOTHING: ProgressTip = { line: null, second: null };

/** "60 kg × 8, 8, 8"; the same weight in a row is said once, without a load only the reps. */
function sessionText(sets: LoggedSet[], unit: WeightUnit, stepKg: number): string {
  const groups: { weight: string; reps: number[] }[] = [];
  for (const s of sets) {
    const weight = settableWeight(s.weight, unit, stepKg);
    const group = groups[groups.length - 1];
    if (group && Number(group.weight) === Number(weight)) group.reps.push(s.repetitions);
    else groups.push({ weight, reps: [s.repetitions] });
  }
  // Hard spaces: "60 kg × 8" never breaks between two lines.
  return groups.map((g) => (Number(g.weight) > 0 ? `${weightText(g.weight, unit).replace(" ", "\u00a0")}\u00a0×\u00a0${g.reps.join(", ")}` : `${g.reps.join(", ")}\u00a0powt.`)).join(", ");
}

/** "62,5 kg × 9", without a load "9 powt.". */
const valuesText = (v: ReadyValues, unit: WeightUnit): string => (Number(v.weight) > 0 ? `${weightText(v.weight, unit).replace(" ", "\u00a0")}\u00a0×\u00a0${v.reps}` : `${v.reps}\u00a0powt.`);

/** Why this is proposed, in facts only (ADR 101, 114). */
function reasonLine(advice: ProgressionAdvice, lastSession: LoggedSet[], unit: WeightUnit, stepKg: number): string {
  if (advice.kind === "back") return `Wcześniej ${sessionText(advice.goal, unit, stepKg)}`;
  if (advice.kind === "less" && advice.why === "break") return "Po przerwie zacznij lżej";
  if (advice.kind === "weight" && advice.why) return "Od 4 treningów bez zmian, czas na większy ciężar";
  return `Ostatnio ${sessionText(lastSession, unit, stepKg)}`;
}

/** "+2,5 kg", "+1 powt."; null when `next` is not more than `last`. */
function moreText(next: ReadyValues, last: ReadyValues, unit: WeightUnit): string | null {
  const kg = Number(next.weight) - Number(last.weight);
  const reps = Number(next.reps) - Number(last.reps);
  // The difference of the numbers shown, so in lb it matches both buttons.
  if (kg > 0.01) return `+${formatNumber(Number((fromKg(Number(next.weight), unit) - fromKg(Number(last.weight), unit)).toFixed(2)))} ${unit}`;
  return kg > -0.01 && reps > 0 ? `+${reps} powt.` : null;
}

export function progressTip({ advice, lastSession, progression, sets, last, suggested, limit, unit, stepKg }: ProgressTipInput): ProgressTip {
  if (!advice || !progression || !lastSession?.length || sets.length >= limit) return NOTHING;
  const goalOf = (setNumber: number) => {
    const goal = suggestedSet(advice, lastSession, setNumber, progression) ?? suggestedSet(advice, lastSession, firstWorkingSet(lastSession), progression);
    return goal && { weight: settableWeight(goal.weight, unit, stepKg), reps: String(goal.reps) };
  };
  const more = suggested && last && moreText(suggested, last, unit);
  const attempt: ProgressTip["second"] = suggested && { label: advice.kind === "less" ? "Lżej" : "Spróbuj", more, values: suggested };

  if (sets.length === 0) {
    if (advice.kind === "set") return { line: `Dziś ${advice.sets} ${advice.sets >= 5 ? "serii" : "serie"} zamiast ${advice.sets - 1}`, second: null };
    if (attempt) return { line: reasonLine(advice, lastSession, unit, stepKg), second: attempt };
    // A warm-up comes first: only say what to aim for after it.
    const goal = last && firstWorkingSet(lastSession) > 1 ? goalOf(1) : null;
    return goal ? { line: `Po rozgrzewce ${valuesText(goal, unit)}`, second: null } : NOTHING;
  }
  if (advice.kind === "set") return NOTHING;

  // Decided by the numbers, not by the button: the same values typed by hand count, and it survives a reload.
  const goals = sets.map((_, i) => goalOf(i + 1)!);
  const reached = (i: number) => Number(sets[i]!.weight) >= Number(goals[i]!.weight) - 0.01;
  const done = sets.map((s, i) => reached(i) && s.repetitions >= Number(goals[i]!.reps));
  const now = sets.length - 1;
  const tooHeavy = reached(now) && sets[now]!.repetitions < progression.repMin;
  if (advice.kind === "weight" && !done[now] && (done.includes(true) || tooHeavy)) {
    // Tried the suggestion and it got too heavy: back to the weight of the last session, once.
    const top = Math.max(...lastSession.map((s) => Number(s.weight)));
    const weight = settableWeight(String(top), unit, stepKg);
    if (!(top > 0) || !last || Number(last.weight) <= Number(weight) + 0.01) return NOTHING;
    const atTop = lastSession.filter((s) => Number(s.weight) === top);
    const same = atTop.find((s) => s.setNumber === sets.length + 1) ?? atTop[atTop.length - 1]!;
    return { line: null, second: { label: "Lżej", more: null, values: { weight, reps: String(same.repetitions) } } };
  }
  if (advice.kind === "less" && !done[now] && attempt && last && Number(attempt.values.weight) < Number(last.weight) - 0.01) return { line: null, second: attempt };
  // Nothing below what was just done, and no jump of reps after a set at the same weight that already fell short.
  const missed = reached(now) && Number(suggested?.reps) - sets[now]!.repetitions > 1;
  if (more && !missed) return { line: null, second: attempt };
  const left = limit - sets.length;
  return { line: done[now] ? (left === 1 ? "Jeszcze raz to samo" : `Jeszcze ${left} razy to samo`) : null, second: null };
}

/** Reps this far outside the range are a wrongly chosen weight, not a better or worse day. */
const REPS_OVER = 3;
const REPS_UNDER = 2;
/** Above this many reps the 1RM formula says too much. */
const COUNTED_REPS = 20;

/**
 * The first workout on a machine whose weights are not known yet (#659, ADR 147): when the last set was far too light or too heavy, the weight
 * that should give the middle of the range, with some reps to spare. Null when the set was close enough: then "Powtórz" is right.
 */
export function newMachineTip({ sets, progression, limit, unit, stepKg }: Pick<ProgressTipInput, "sets" | "progression" | "limit" | "unit" | "stepKg">): ProgressTip | null {
  const last = sets[sets.length - 1];
  if (!last || !progression || sets.length >= limit) return null;
  const { repMin, repMax } = progression;
  const light = last.repetitions >= repMax + REPS_OVER;
  const heavy = last.repetitions <= repMin - REPS_UNDER;
  if (!(light && progression.addWeight) && !(heavy && progression.lighter)) return null;
  const from = Number(last.weight);
  const step = adviceStep(stepKg, unit);
  const fits = (from * (1 + Math.min(last.repetitions, COUNTED_REPS) / 30)) / (1 + repMax / 30);
  const weight = settableWeight(String(Number((Math.floor(fits / step + 1e-9) * step).toFixed(2))), unit, stepKg);
  if (!(Number(weight) > 0) || (light ? Number(weight) <= from + 0.01 : Number(weight) >= from - 0.01)) return null;
  const values = { weight, reps: String(Math.round((repMin + repMax) / 2)) };
  return light
    ? { line: "Poszło lekko, możesz dołożyć", second: { label: "Spróbuj", more: moreText(values, { weight: last.weight, reps: String(last.repetitions) }, unit), values } }
    : { line: "Tu jest ciężej, weź mniej", second: { label: "Lżej", more: null, values } };
}
