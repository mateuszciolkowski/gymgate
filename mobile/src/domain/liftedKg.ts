import { plural } from "./formatters";
import { workSets } from "./timedSets";
import { fromKg, type WeightUnit } from "./weightUnit";

/**
 * Lifted kilograms and what they compare to (#598, ADR 119, fixture `liftedKg.json`). Weight counts as typed: dumbbells are
 * not doubled and a body-weight exercise adds only its extra load. Same module in both clients.
 */
export interface LiftedItem {
  exercise?: { name: string } | null;
  sets: readonly { weight: string | number; repetitions: number; warmUp?: boolean | null }[];
}

/** On these the weight takes load off the lifter, so it is not lifted. */
const HELPED = /wspomagan|podciąganie.*(na maszynie|z gum)/i;

export const liftedKg = (items: readonly LiftedItem[]): number =>
  items.reduce((sum, item) => (HELPED.test(item.exercise?.name ?? "") ? sum : workSets(item.sets).reduce((s, set) => s + (Number(set.weight) || 0) * set.repetitions, sum)), 0);

/** Finished workouts only: the calendar month of `now` on this device and everything. */
export function liftedTotals(workouts: readonly { status: string; workoutDate: string; items: readonly LiftedItem[] }[], now: Date): { month: number; all: number } {
  const total = { month: 0, all: 0 };
  for (const w of workouts) {
    if (w.status !== "COMPLETED") continue;
    const kg = liftedKg(w.items);
    const date = new Date(w.workoutDate);
    total.all += kg;
    if (date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()) total.month += kg;
  }
  return total;
}

/** The last 30 days, today included. */
export function liftedLast30(workouts: Parameters<typeof liftedTotals>[0], now: Date): number {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29).getTime();
  return workouts.reduce((sum, w) => (w.status === "COMPLETED" && Date.parse(w.workoutDate) >= from && Date.parse(w.workoutDate) <= now.getTime() ? sum + liftedKg(w.items) : sum), 0);
}

/** Typical weights, rounded; `of` is the genitive ("do wagi słonia brakuje"). */
export const THINGS = [
  { id: "washer", kg: 70, one: "pralka", few: "pralki", many: "pralek", of: "pralki" },
  { id: "motorcycle", kg: 200, one: "motocykl", few: "motocykle", many: "motocykli", of: "motocykla" },
  { id: "car", kg: 1500, one: "samochód", few: "samochody", many: "samochodów", of: "samochodu" },
  { id: "elephant", kg: 6000, one: "słoń", few: "słonie", many: "słoni", of: "słonia" },
  { id: "bus", kg: 12000, one: "autobus", few: "autobusy", many: "autobusów", of: "autobusu" },
  { id: "truck", kg: 40000, one: "pełna ciężarówka", few: "pełne ciężarówki", many: "pełnych ciężarówek", of: "pełnej ciężarówki" },
  { id: "plane", kg: 180000, one: "samolot pasażerski", few: "samoloty pasażerskie", many: "samolotów pasażerskich", of: "samolotu pasażerskiego" },
  { id: "tower", kg: 7300000, one: "wieża Eiffla", few: "wieże Eiffla", many: "wież Eiffla", of: "wieży Eiffla" },
] as const satisfies readonly { id: string; kg: number; one: string; few: string; many: string; of: string }[];

/** "8 400 kg": whole units with a hard space between thousands. */
export const bigWeight = (kg: number, unit: WeightUnit): string => `${String(Math.round(fromKg(kg, unit))).replace(/\B(?=(\d{3})+$)/g, "\u00a0")}\u00a0${unit}`;

export type ThingId = (typeof THINGS)[number]["id"];

/** The heaviest thing the kilograms outweigh (or the given one), as the drawing to show, a sentence and what the thing weighs. */
export function compareLifted(kg: number, unit: WeightUnit, id?: ThingId): { thing: ThingId; text: string; note: string } {
  const thing = THINGS.find((t) => t.id === id) ?? THINGS.filter((t) => t.kg <= kg).at(-1) ?? THINGS[0];
  const count = Math.floor(kg / thing.kg);
  const text =
    count === 0 ? `Do wagi ${thing.of} brakuje ${bigWeight(thing.kg - kg, unit)}` : count === 1 ? `To więcej, niż waży ${thing.one}` : `To tyle, co ${count} ${plural(count, thing.one, thing.few, thing.many)}`;
  return { thing: thing.id, text, note: `${thing.one[0]!.toUpperCase()}${thing.one.slice(1)} waży ok. ${bigWeight(thing.kg, unit)}` };
}

/** The fun fact on Start (ADR 120): periods ending today, and how many of a thing still read well. */
const FACT_PERIODS = [
  { days: 7, period: "Ostatnie 7 dni" },
  { days: 21, period: "Ostatnie 3 tygodnie" },
  { days: 90, period: "Ostatnie 3 miesiące" },
  { days: Infinity, period: "Od początku" },
];
const FACT_MAX = 30;
/** The card comes back every so many days, so it stays a treat. */
export const FACT_EVERY = 4;

/**
 * One comparison every few days, null in between. The period changes every time and then the thing, the same on both clients. A longer period that
 * adds nothing to a shorter one is left out; null when nothing was lifted that outweighs at least the lightest thing.
 */
export function liftedFact(workouts: Parameters<typeof liftedTotals>[0], now: Date): { kg: number; thing: ThingId; period: string; text: string } | null {
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
  if (day % FACT_EVERY) return null;
  const turn = day / FACT_EVERY;
  const done = workouts.filter((w) => w.status === "COMPLETED").map((w) => ({ at: new Date(w.workoutDate).getTime(), kg: liftedKg(w.items) }));
  let last = 0;
  const facts = FACT_PERIODS.flatMap(({ days, period }) => {
    const from = days === Infinity ? -Infinity : new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1).getTime();
    const kg = done.reduce((sum, w) => (w.at >= from ? sum + w.kg : sum), 0);
    const things = THINGS.filter((t) => kg >= t.kg && kg / t.kg < FACT_MAX + 1);
    if (kg <= last || !things.length) return [];
    last = kg;
    return [{ kg, period, things }];
  });
  if (!facts.length) return null;
  const { kg, period, things } = facts[turn % facts.length]!;
  const thing = things[Math.floor(turn / facts.length) % things.length]!;
  const count = Math.floor(kg / thing.kg);
  const word = plural(count, thing.one, thing.few, thing.many);
  const compared = count === 1 ? `więcej, niż waży ${word}` : `tyle, ile ${word === thing.few ? "ważą" : "waży"} ${count} ${word}`;
  return { kg, thing: thing.id, period, text: `Udało się podnieść ${compared}` };
}
