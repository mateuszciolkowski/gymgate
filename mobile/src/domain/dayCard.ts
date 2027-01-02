/**
 * The cards of the day on Start (ADR 172): what is worth seeing now, picked from the moment and the user's own data, enough to fill
 * the screen: a chart alone or two short cards. The rest take turns by the day. Same module in both clients (fixture `dayCard.json`).
 */
import { atLastPlace, countedOnly, dipNote, planAdvices, todayTarget, type DipNote, type HintPlan, type HintWorkout, type UnitOf } from "./homeHints";
import { compareLifted, FACT_EVERY, liftedFact, liftedLast30, type liftedTotals } from "./liftedKg";
import { homeGymId } from "./machineRatio";
import { plural, weeksWord, workoutsWord } from "./formatters";
import type { ProgressionSettings } from "./progression";
import { sessionSeries } from "./strengthMetrics";
import { goalOfWeek, localDayNumber, weekIndex, weeklyStreak, type GoalPeriod } from "./weeklyStreak";
import { settableWeight, unitKey, weightText, type WeightUnit } from "./weightUnit";
import { recordText, workoutRecords, type RecordPlace } from "./workoutSummary";

/** Progress has something to show from this many workouts on. */
export const FIRST_WORKOUTS = 3;
/** So many days without training is coming back, not a day off. */
const BREAK_DAYS = 10;
const PROGRESS_SESSIONS = 3;
/** An exercise not done for longer is not what the user is working on now. */
const PROGRESS_FRESH_DAYS = 28;
const PROGRESS_MAX = 6;
const MONTH_DAYS = 30;
const DAY_MS = 86_400_000;

export interface ProgressLine {
  exerciseId: string;
  name: string;
  /** The heaviest set of each session, oldest first. */
  points: { date: string; kg: number }[];
}

export type DayCard =
  | { kind: "first"; done: number }
  | { kind: "record" | "break" | "target" | "near"; exerciseId: string; label: string; value: string; note: string }
  | { kind: "stat"; label: string; value: string; note: string }
  | ({ kind: "dip" } & DipNote)
  | { kind: "fact"; fact: NonNullable<ReturnType<typeof liftedFact>> }
  | { kind: "progress"; lines: ProgressLine[] };

interface DayInput {
  workouts: HintWorkout[];
  now: Date;
  /** The day whose turn it is; null without one. */
  plan: HintPlan | null;
  /** Today's workout is done. */
  doneToday: boolean;
  settings: ProgressionSettings;
  step: number;
  bodyKg: number | null;
  unitOf: UnitOf;
  defaultGymId: string | null;
  place: RecordPlace;
  /** The user's weekly goals; null when none was set. */
  goals: readonly GoalPeriod[] | null;
}

/** Growing exercises of the plan (of all without one), the biggest gain first. */
function progressLines(done: HintWorkout[], plan: HintPlan | null, now: Date, home: string | null): ProgressLine[] {
  const inPlan = plan && new Set(plan.items.map((i) => i.exerciseId));
  const names = new Map(done.flatMap((w) => w.items.filter((i) => !inPlan || inPlan.has(i.exerciseId)).map((i) => [i.exerciseId, i.exercise.name] as const)));
  const gain = ({ points }: ProgressLine) => (points.at(-1)!.kg - points[0]!.kg) / points[0]!.kg;
  return [...names]
    .map(([exerciseId, name]) => ({
      exerciseId,
      name,
      points: sessionSeries(atLastPlace(done, exerciseId, home, false), exerciseId, "weight").filter((p) => p.value > 0).map((p) => ({ date: p.workoutDate, kg: p.value })),
    }))
    .filter((l) => l.points.length >= PROGRESS_SESSIONS && gain(l) > 0 && now.getTime() - Date.parse(l.points.at(-1)!.date) <= PROGRESS_FRESH_DAYS * DAY_MS)
    .sort((a, b) => gain(b) - gain(a))
    .slice(0, PROGRESS_MAX);
}

/** The last month of a line, or null when it says nothing new: no gain, or the whole line is that short. */
export function lastMonth(line: ProgressLine, now: Date): ProgressLine | null {
  const points = line.points.filter((p) => now.getTime() - Date.parse(p.date) <= MONTH_DAYS * DAY_MS);
  return points.length >= 2 && points.length < line.points.length && points.at(-1)!.kg > points[0]!.kg ? { ...line, points } : null;
}

/** "+17,5 kg" between the first and the last point. */
export const gainText = ({ points }: ProgressLine, unit: WeightUnit): string =>
  `+${weightText(points.at(-1)!.kg - points[0]!.kg, unit)}`;

/** The points as an SVG path in a box of `width` x `height`; `pad` keeps the line and its end dot inside. */
export function linePath({ points }: ProgressLine, width: number, height: number, pad: number): { path: string; end: { x: number; y: number } } {
  const kg = points.map((p) => p.kg);
  const low = Math.min(...kg);
  const span = Math.max(...kg) - low || 1;
  const at = points.map((p, i) => ({
    x: Math.round((pad + (i * (width - 2 * pad)) / (points.length - 1)) * 10) / 10,
    y: Math.round((height - pad - ((p.kg - low) / span) * (height - 2 * pad)) * 10) / 10,
  }));
  return { path: at.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(""), end: at.at(-1)! };
}

const IN_MONTH = ["styczniu", "lutym", "marcu", "kwietniu", "maju", "czerwcu", "lipcu", "sierpniu", "wrześniu", "październiku", "listopadzie", "grudniu"];

/** The kilograms of the last 30 days against something heavy; from the first workout on. */
function liftedCard(workouts: Parameters<typeof liftedTotals>[0], now: Date): DayCard | null {
  const kg = liftedLast30(workouts, now);
  const { thing, text } = compareLifted(kg, "kg");
  return text.startsWith("To ") ? { kind: "fact", fact: { kg, thing, period: "Ostatnie 30 dni", text } } : null;
}

/** What the training adds up to. The number of workouts is always there, so Start always has a card. */
function statCards(workouts: Parameters<typeof liftedTotals>[0], now: Date, goals: readonly GoalPeriod[] | null): DayCard[] {
  const cards: DayCard[] = [];
  const { streak } = weeklyStreak([...workouts], now, undefined, goals ?? []);
  if (streak >= 2)
    cards.push({
      kind: "stat",
      label: "Regularnie",
      value: `${streak} ${weeksWord(streak)} z rzędu`,
      note: goals && goalOfWeek(goals, weekIndex(localDayNumber(now))) > 1 ? "Cel tygodnia zrobiony za każdym razem" : "Co tydzień co najmniej jeden trening",
    });
  const dates = workouts.filter((w) => w.status === "COMPLETED").map((w) => new Date(w.workoutDate));
  const inMonth = (back: number) => {
    const month = new Date(now.getFullYear(), now.getMonth() - back, 1);
    return { name: IN_MONTH[month.getMonth()]!, count: dates.filter((d) => d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth()).length };
  };
  const [month, before] = [inMonth(0), inMonth(1)];
  if (before.count > 0 && month.count > before.count) cards.push({ kind: "stat", label: `W ${month.name}`, value: `${month.count} ${workoutsWord(month.count)}`, note: `To więcej niż w ${before.name}, wtedy było ${before.count}` });
  const lifted = liftedCard(workouts, now);
  if (lifted) cards.push(lifted);
  const total = dates.length;
  const next = [5, 10, 25].find((n) => n > total) ?? (Math.floor(total / 50) + 1) * 50;
  cards.push({ kind: "stat", label: "Od początku", value: `${total} ${workoutsWord(total)}`, note: `Do ${next} brakuje ${next - total}` });
  return cards;
}

export function dayCards({ workouts, now, plan, doneToday, settings, step, bodyKg, unitOf, defaultGymId, place, goals }: DayInput): DayCard[] {
  if (workouts.some((w) => w.status === "DRAFT")) return [];
  const done = countedOnly(workouts);
  if (done.length < FIRST_WORKOUTS) {
    const lifted = liftedCard(workouts, now);
    return plan ? [{ kind: "first", done: done.length }, ...(lifted ? [lifted] : [])] : [];
  }
  const home = homeGymId(defaultGymId, done);
  const day = (iso: string) => localDayNumber(new Date(iso));
  const today = localDayNumber(now);
  const series = (exerciseId: string) => sessionSeries(atLastPlace(done, exerciseId, home, false), exerciseId, "weight");
  const itemOf = (exerciseId: string) => done.flatMap((w) => w.items).find((i) => i.exerciseId === exerciseId);
  const unitAt = (exerciseId: string, workoutId: string) => {
    const w = done.find((x) => x.id === workoutId);
    return unitOf(unitKey(exerciseId, w?.items.find((i) => i.exerciseId === exerciseId)?.gymMachineId, w?.gymId ?? home));
  };
  const planned = plan ? [...plan.items].sort((a, b) => a.orderInPlan - b.orderInPlan) : [];

  /** What this very moment asks for; it goes first. */
  const lead = (): DayCard | null => {
    if (doneToday) {
      const records = workoutRecords(workouts, place);
      const found = done.filter((w) => day(w.workoutDate) === today).flatMap((w) => (records.get(w.id) ?? []).map((record) => ({ record, w })));
      const top = found[0];
      if (top) {
        const { exerciseId, seconds, weight } = top.record;
        const exercise = itemOf(exerciseId)?.exercise;
        const points = series(exerciseId);
        const before = points[points.findIndex((p) => p.workoutId === top.w.id) - 1]?.value ?? 0;
        return {
          kind: "record",
          exerciseId,
          label: found.length === 1 ? "Nowy rekord" : `${found.length} ${plural(found.length, "nowy rekord", "nowe rekordy", "nowych rekordów")}`,
          value: recordText(top.record, exercise?.equipment === "BODYWEIGHT"),
          note: [exercise?.name, seconds === undefined && before > 0 && before < weight && `poprzednio ${weightText(before, "kg")}`].filter(Boolean).join(", "),
        };
      }
    } else {
      const away = today - Math.max(...done.map((w) => day(w.workoutDate)));
      if (away >= BREAK_DAYS) {
        const lighter = planAdvices(workouts, now, plan, settings, step, bodyKg, unitOf, defaultGymId).find((a) => a.advice.kind === "less");
        for (const { exerciseId, exercise } of lighter ? planned.filter((i) => i.exerciseId === lighter.exerciseId) : planned) {
          const last = series(exerciseId).at(-1);
          if (!last || last.value <= 0) continue;
          const was = weightText(last.value, unitAt(exerciseId, last.workoutId));
          return lighter
            ? { kind: "break", exerciseId, label: "Na początek lżej", value: weightText(settableWeight(lighter.advice.weight, lighter.unit, step), lighter.unit), note: `${exercise.name}, przed przerwą ${was}` }
            : { kind: "break", exerciseId, label: exercise.name, value: was, note: "Tyle było przed przerwą. Zacznij spokojnie." };
        }
      }
    }

    const dip = dipNote(workouts, now, defaultGymId);
    if (dip) return { kind: "dip", ...dip };
    const fact = liftedFact(workouts, now);
    return fact && { kind: "fact", fact };
  };

  const hints: DayCard[] = [];
  if (!doneToday) {
    const target = todayTarget(planAdvices(workouts, now, plan, settings, step, bodyKg, unitOf, defaultGymId), step);
    if (target) hints.push({ kind: "target", exerciseId: target.exerciseId, label: "Podpowiedź na dziś", value: target.title, note: target.detail });
    // One step from a round weight never lifted before.
    for (const { exerciseId, exercise } of planned) {
      const points = series(exerciseId);
      const last = points.at(-1);
      if (!last || last.value < 20 || itemOf(exerciseId)?.exercise.equipment === "BODYWEIGHT" || unitAt(exerciseId, last.workoutId) !== "kg") continue;
      const round = (Math.floor(last.value / 10) + 1) * 10;
      if (round - last.value > step || points.some((p) => p.value >= round)) continue;
      hints.push({ kind: "near", exerciseId, label: exercise.name, value: `${weightText(round - last.value, "kg")} do ${round} kg`, note: `Ostatnio ${weightText(last.value, "kg")}` });
      break;
    }
  }
  const stats = statCards(workouts, now, goals);
  // A hint sits next to a number, so two cards never repeat each other.
  const short = [...hints.flatMap((hint, i) => [hint, ...stats.slice(i, i + 1)]), ...stats.slice(hints.length)];
  // Counted without the days of the fun fact, or a card that always falls on them would never show.
  const turn = today - Math.floor(today / FACT_EVERY);
  const first = lead();
  if (first) {
    const others = short.filter((c) => c.kind !== first.kind && !("exerciseId" in c && "exerciseId" in first && c.exerciseId === first.exerciseId));
    return [first, ...others.slice(turn % others.length).slice(0, 1)];
  }
  const lines = progressLines(done, plan, now, home);
  const days: DayCard[][] = [];
  for (let i = 0; i < short.length; i += 2) days.push(short.length > 1 ? [short[i]!, short[i + 1] ?? short[0]!] : short);
  if (lines.length > 0) {
    // The next round starts from another exercise.
    const from = Math.floor(turn / (days.length + 1)) % lines.length;
    days.unshift([{ kind: "progress", lines: [...lines.slice(from), ...lines.slice(0, from)] }]);
  }
  return days[turn % days.length]!;
}

/** Workouts of this week against the goal: the user's own, else the days of the active plan. */
export function weekTile(workouts: readonly { status: string; workoutDate: string }[], now: Date, goals: readonly GoalPeriod[] | null, planDays: number): { done: number; goal: number; text: string } {
  const goal = goals ? goalOfWeek(goals, weekIndex(localDayNumber(now))) : Math.max(1, planDays);
  const done = weeklyStreak([...workouts], now).currentWeekCount;
  return { done, goal, text: done > goal ? `${done} ${workoutsWord(done)}` : `${done} z ${goal} ${goal === 1 ? "treningu" : "treningów"}` };
}
