import { plural } from "./formatters";
import type { THING_SHAPES } from "./thingShapes";
import { fromKg, type WeightUnit } from "./weightUnit";

/**
 * Lifted kilograms and what they compare to (#598, ADR 119, fixture `liftedKg.json`). Weight counts as typed: dumbbells are
 * not doubled and a body-weight exercise adds only its extra load. Same module in both clients.
 */
export interface LiftedItem {
  exercise?: { name: string } | null;
  sets: readonly { weight: string | number; repetitions: number }[];
}

/** On these the weight takes load off the lifter, so it is not lifted. */
const HELPED = /wspomagan|podciąganie.*(na maszynie|z gum)/i;

export const liftedKg = (items: readonly LiftedItem[]): number =>
  items.reduce((sum, item) => (HELPED.test(item.exercise?.name ?? "") ? sum : item.sets.reduce((s, set) => s + (Number(set.weight) || 0) * set.repetitions, sum)), 0);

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

/** Typical weights, rounded; `of` is the genitive ("do słonia brakuje"). */
export const THINGS = [
  { id: "washer", kg: 70, one: "pralka", few: "pralki", many: "pralek", of: "pralki" },
  { id: "motorcycle", kg: 200, one: "motocykl", few: "motocykle", many: "motocykli", of: "motocykla" },
  { id: "piano", kg: 500, one: "fortepian", few: "fortepiany", many: "fortepianów", of: "fortepianu" },
  { id: "car", kg: 1500, one: "samochód", few: "samochody", many: "samochodów", of: "samochodu" },
  { id: "elephant", kg: 6000, one: "słoń", few: "słonie", many: "słoni", of: "słonia" },
  { id: "bus", kg: 12000, one: "autobus", few: "autobusy", many: "autobusów", of: "autobusu" },
  { id: "truck", kg: 40000, one: "tir z ładunkiem", few: "tiry z ładunkiem", many: "tirów z ładunkiem", of: "tira z ładunkiem" },
  { id: "whale", kg: 130000, one: "płetwal błękitny", few: "płetwale błękitne", many: "płetwali błękitnych", of: "płetwala błękitnego" },
  { id: "plane", kg: 180000, one: "Boeing 747", few: "Boeingi 747", many: "Boeingów 747", of: "Boeinga 747" },
  { id: "station", kg: 420000, one: "stacja kosmiczna", few: "stacje kosmiczne", many: "stacji kosmicznych", of: "stacji kosmicznej" },
  { id: "rocket", kg: 2900000, one: "rakieta księżycowa", few: "rakiety księżycowe", many: "rakiet księżycowych", of: "rakiety księżycowej" },
  { id: "tower", kg: 7300000, one: "wieża Eiffla", few: "wieże Eiffla", many: "wież Eiffla", of: "wieży Eiffla" },
] as const satisfies readonly { id: keyof typeof THING_SHAPES; kg: number; one: string; few: string; many: string; of: string }[];

export type Thing = (typeof THINGS)[number];

export interface Weighing {
  thing: Thing;
  /** How many of the thing the kilograms make; 0 = the thing is still heavier. */
  count: number;
  /** -1 = the thing's pan is down, 1 = the kilograms' pan is down. */
  tilt: number;
  text: string;
}

/** "8 400 kg": whole units with a hard space between thousands. */
export const bigWeight = (kg: number, unit: WeightUnit): string => `${String(Math.round(fromKg(kg, unit))).replace(/\B(?=(\d{3})+$)/g, "\u00a0")}\u00a0${unit}`;

/** Kilograms against one thing: the heaviest one already outweighed, or `picked`. */
export function weigh(kg: number, unit: WeightUnit, picked?: string): Weighing {
  const thing = THINGS.find((t) => t.id === picked) ?? THINGS.filter((t) => t.kg <= kg).at(-1) ?? THINGS[0];
  const count = Math.floor(kg / thing.kg);
  const lead = kg / (thing.kg * Math.max(1, count)) - 1;
  const tilt = count === 0 ? Math.min(lead, -0.3) : Math.min(1, Math.max(lead, 0.3));
  const text =
    count === 0 ? `Do ${thing.of} brakuje ${bigWeight(thing.kg - kg, unit)}` : count === 1 ? `Więcej niż ${thing.one}` : `To jak ${count} ${plural(count, thing.one, thing.few, thing.many)}`;
  return { thing, count, tilt, text };
}

/** What can go on the other pan: the last four things outweighed and the next one to beat. */
export function weighable(kg: number): Thing[] {
  const beaten = THINGS.filter((t) => t.kg <= kg).length;
  return THINGS.slice(Math.max(0, beaten - 4), beaten + 1);
}
