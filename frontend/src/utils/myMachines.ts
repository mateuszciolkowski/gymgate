/**
 * "Moje maszyny" (#694, ADR 165, fixture `myMachines.json`): which exercises are done on one piece of equipment, and the
 * user's machines per gym with a name, a photo and the last results. Same module in both clients.
 */
import { isMachineExercise } from "./machineRatio";
import { sameChain } from "./gymSearch";
import type { GymSetResult, GymSetupResult } from "./gymResults";

export interface MachineRow {
  id: string;
  gymId: string;
  name: string;
  /** Names the machine of the items without `gymMachineId`. */
  ordinary?: boolean;
  /** `stationOf` the exercise it was added from; missing on rows older than ADR 165. */
  station?: string | null;
  /** Picked by the user; empty = every exercise of the station. */
  exerciseIds?: readonly string[];
  thumb?: string | null;
  /** Who made it (ADR 169). */
  brand?: string | null;
  /** The ready machine it was picked from (ADR 167). */
  sharedId?: string | null;
}
/** A machine an admin made available to everybody (ADR 167). */
export interface ReadyMachine {
  id: string;
  gymId: string;
  name: string;
  /** Who made it, when the admin knows. */
  brand?: string | null;
  station: string | null;
  exerciseIds: string[];
  thumb: string | null;
}
export interface StationExercise {
  id: string;
  name?: string;
  equipment?: string | null;
}

/** Equipment that several exercises share, with the name it has until the user gives one. */
const SHARED: Record<string, string> = {
  cable: "Brama",
  pulldown: "Wyciąg górny",
  row: "Wyciąg dolny",
  butterfly: "Motylek",
  legPress: "Suwnica",
  assisted: "Maszyna ze wspomaganiem",
  smith: "Suwnica Smitha",
};
export const ORDINARY = "Zwykła maszyna";

/** The equipment an exercise is done on: a shared one, or "ex:<id>" for a machine of its own; null without a machine. */
export function stationOf(e: StationExercise): string | null {
  if (!isMachineExercise(e.equipment)) return null;
  const name = (e.name ?? "").toLowerCase();
  if (/smith/.test(name)) return "smith";
  if (e.equipment === "CABLE") {
    if (/ściąganie drążka|wyciągu górnego/.test(name)) return "pulldown";
    return /wiosłowanie/.test(name) ? "row" : "cable";
  }
  if (/suwnic/.test(name)) return "legPress";
  if (/motyl|peck|rozpiętki/.test(name)) return "butterfly";
  if (/^(dipy|podciąganie)/.test(name)) return "assisted";
  return `ex:${e.id}`;
}

export const isShared = (station: string | null | undefined): boolean => !!station && station in SHARED;

/** What an ordinary machine without a name is called next to the user's named ones. */
export const stationName = (station: string | null | undefined): string => SHARED[station ?? ""] ?? ORDINARY;

const picked = (m: MachineRow) => (m.exerciseIds?.length ? m.exerciseIds : null);

/** Whether the machine is for this exercise; a row that says nothing (older than ADR 165) is for every one. */
export function machineFits(m: MachineRow, e: StationExercise): boolean {
  const ids = picked(m);
  return ids ? ids.includes(e.id) : !m.station || m.station === stationOf(e);
}

/** The row that names the ordinary machine of this exercise at the gym. */
export const ordinaryRow = <M extends MachineRow>(machines: readonly M[], gymId: string | null, e: StationExercise): M | undefined =>
  machines.find((m) => m.ordinary && m.gymId === gymId && machineFits(m, e));

export interface MyMachine {
  /** "m:<row id>", or "o:<gym>|<station>" for an ordinary machine without a row. */
  key: string;
  id: string | null;
  gym: string;
  name: string;
  /** The user gave it a name, or it needs none: a machine of one exercise is called like the exercise. */
  named: boolean;
  ordinary: boolean;
  station: string | null;
  /** For many exercises (a cable station) or for one. */
  many: boolean;
  thumb: string | null;
  /** The newest result first, then those without one. */
  exercises: { id: string; name: string; last: GymSetResult | null }[];
}

/** Every machine the user trained on or added, the gyms in the order of `results` (newest first), shared equipment first. */
export function myMachines(a: { results: readonly GymSetupResult[]; machines: readonly MachineRow[]; exercises: readonly StationExercise[] }): MyMachine[] {
  const byId = new Map(a.exercises.map((e) => [e.id, e]));
  const nameOf = (id: string) => byId.get(id)?.name ?? "";
  const results = a.results.filter((r) => isMachineExercise(byId.get(r.exerciseId)?.equipment));
  const rowOf = (r: GymSetupResult) =>
    r.machineId ? a.machines.find((m) => m.id === r.machineId) : ordinaryRow(a.machines, r.gym, byId.get(r.exerciseId)!);

  const groups = new Map<string, { row: MachineRow | null; gym: string; station: string | null; results: GymSetupResult[] }>();
  for (const r of results) {
    const row = rowOf(r) ?? null;
    // Without a gym there is no place to name the machine in.
    if (!row && r.gym === "none") continue;
    const station = row?.station ?? stationOf(byId.get(r.exerciseId)!);
    const key = row ? `m:${row.id}` : `o:${r.gym}|${station}`;
    const group = groups.get(key) ?? { row, gym: row?.gymId ?? r.gym, station, results: [] };
    group.results.push(r);
    groups.set(key, group);
  }
  for (const m of a.machines) if (!groups.has(`m:${m.id}`)) groups.set(`m:${m.id}`, { row: m, gym: m.gymId, station: m.station ?? null, results: [] });

  const list = [...groups].map(([key, g]): MyMachine => {
    const done = g.results.map((r) => ({ id: r.exerciseId, name: nameOf(r.exerciseId), last: r.last }));
    const more = (g.row ? (picked(g.row) ?? []) : []).filter((id) => byId.has(id) && !done.some((e) => e.id === id)).map((id) => ({ id, name: nameOf(id), last: null }));
    const exercises = [...done, ...more];
    const ids = g.row && picked(g.row);
    const many = ids ? ids.length > 1 : isShared(g.station) || exercises.length > 1;
    return {
      key,
      id: g.row?.id ?? null,
      gym: g.gym,
      name: g.row?.name ?? (isShared(g.station) ? stationName(g.station) : (exercises[0]?.name ?? ORDINARY)),
      named: !!g.row || !isShared(g.station),
      ordinary: !g.row || !!g.row.ordinary,
      station: g.station,
      many,
      thumb: g.row?.thumb ?? null,
      exercises,
    };
  });
  const newest = (m: MyMachine) => m.exercises[0]?.last?.date ?? "";
  const gymNewest = new Map<string, string>();
  for (const m of list) if (newest(m) > (gymNewest.get(m.gym) ?? "")) gymNewest.set(m.gym, newest(m));
  const gymDate = (m: MyMachine) => gymNewest.get(m.gym) ?? "";
  return list.sort(
    (x, y) =>
      gymDate(y).localeCompare(gymDate(x)) || x.gym.localeCompare(y.gym) || Number(y.many) - Number(x.many) || newest(y).localeCompare(newest(x)) || x.key.localeCompare(y.key),
  );
}

/**
 * The machine a first item of an exercise starts on at a gym: the shared one (a cable station) that another exercise of
 * this workout is already on. Null when there is none, so the item starts on the ordinary one.
 */
export function machineOfWorkout(items: readonly { gymMachineId?: string | null; orderInWorkout?: number }[], machines: readonly MachineRow[], e: StationExercise): string | null {
  const newest = [...items].sort((x, y) => (y.orderInWorkout ?? 0) - (x.orderInWorkout ?? 0));
  for (const i of newest) {
    const m = i.gymMachineId ? machines.find((x) => x.id === i.gymMachineId) : undefined;
    if (m && (m.station || picked(m)) && machineFits(m, e)) return m.id;
  }
  return null;
}

/** The machine under a key; an ordinary one keeps being found after it got its row, so its window stays open. */
export const machineByKey = (list: readonly MyMachine[], key: string | null): MyMachine | null =>
  list.find((m) => m.key === key) ?? list.find((m) => m.ordinary && `o:${m.gym}|${m.station}` === key) ?? null;

/** The machine of a choice in the workout (`machineSetups`), also one not trained on yet; the ordinary one has no `gymMachineId`. */
export function machineOfChoice(list: readonly MyMachine[], choice: { rowId: string | null; label: string }, gym: string, e: StationExercise): MyMachine {
  const station = stationOf(e);
  const key = choice.rowId ? `m:${choice.rowId}` : `o:${gym}|${station}`;
  const name = e.name ?? "";
  return (
    machineByKey(list, key) ?? {
      key, id: choice.rowId, gym, name: isShared(station) ? stationName(station) : name, named: !isShared(station), ordinary: true, station, many: isShared(station), thumb: null, exercises: [{ id: e.id, name, last: null }],
    }
  );
}

/** The exercises marked for a machine: those the user picked, else the whole station, else what was done on it. */
export function usesOf(m: Pick<MyMachine, "id" | "station" | "exercises">, machines: readonly MachineRow[], exercises: readonly StationExercise[]): string[] {
  const row = machines.find((x) => x.id === m.id);
  const ids = row && picked(row);
  if (ids) return [...ids];
  return m.station ? exercises.filter((e) => stationOf(e) === m.station).map((e) => e.id) : m.exercises.map((e) => e.id);
}

/** What to save: nothing picked when it is the whole station, so an exercise added later belongs to it too. */
export function usesToSave(ids: readonly string[], station: string | null, exercises: readonly StationExercise[]): string[] {
  const all = station ? exercises.filter((e) => stationOf(e) === station).map((e) => e.id) : [];
  return all.length > 0 && all.length === ids.length && all.every((id) => ids.includes(id)) ? [] : [...ids];
}

/**
 * The ready machine an unnamed one at a gym turns out to be, without asking (ADR 168): the most picked one (`here` keeps the
 * server's order). Null when the user told machines apart here themselves, or has results here and there are several to choose from.
 */
export function defaultReady(here: readonly ReadyMachine[], a: { gymId: string; exercise: StationExercise; machines: readonly MachineRow[]; trained: boolean }): ReadyMachine | null {
  const known = a.machines.some((m) => m.gymId === a.gymId && machineFits(m, a.exercise));
  return known || (a.trained && here.length > 1) ? null : (here[0] ?? null);
}

/** Makers met most often in gyms, proposed after those already used. */
const BRANDS = ["Technogym", "Life Fitness", "Hammer Strength", "Matrix", "Panatta", "gym80", "Precor", "Cybex"];
const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Brands to tap while one is typed; `used`: those of this gym first (ADR 169). */
export function brandIdeas(typed: string, used: readonly string[]): string[] {
  const all = [...used, ...BRANDS].filter((b, i, list) => list.findIndex((x) => sameText(x, b)) === i);
  return all.filter((b) => b.toLowerCase().includes(typed.trim().toLowerCase()) && !sameText(b, typed)).slice(0, 4);
}
/** One spelling of a brand, or the same machines would not match. */
export const brandName = (typed: string, used: readonly string[]): string => [...used, ...BRANDS].find((b) => sameText(b, typed)) ?? typed.trim();
/** "Brama Technogym", "Brama 2": a name nobody has to type; `brand` may be empty. */
export function brandedName(station: string | null, brand: string, taken: readonly (string | null)[]): string {
  const what = isShared(station) ? stationName(station) : brand ? "Maszyna" : "Inna maszyna";
  const base = `${what} ${brand}`.trim().slice(0, 37);
  for (let n = 1; ; n++) {
    const name = n === 1 ? base : `${base} ${n}`;
    if (!taken.some((t) => t && sameText(t, name))) return name;
  }
}
/** Of the ready machines of one brand, those that may stand at this gym too: its own first, one of each name, none the user has here. */
export function brandMatches(list: readonly ReadyMachine[], a: { gymId: string; exercise: StationExercise; machines: readonly MachineRow[] }): ReadyMachine[] {
  const mine = a.machines.filter((m) => m.gymId === a.gymId);
  const free = list.filter((r) => machineFits(r, a.exercise) && !mine.some((m) => m.sharedId === r.id || sameText(m.name, r.name)));
  const here = [...free.filter((r) => r.gymId === a.gymId), ...free.filter((r) => r.gymId !== a.gymId)];
  return here.filter((r, i) => here.findIndex((x) => sameText(x.name, r.name)) === i).slice(0, 5);
}

/** Names to tap when a machine gets one, without those already given at the gym. */
export const nameIdeas = (station: string | null, taken: readonly (string | null)[] = []): string[] =>
  (station === "cable" ? ["Brama wąska", "Brama szeroka", "Przy oknie", "Nowsza"] : ["Nowsza", "Starsza", "Przy oknie", "Po lewej"]).filter((idea) => !taken.includes(idea));

/** What a machine can be used for, when the user changes it: its exercises first, then the other machine exercises by name. */
export function exercisesToPick<E extends StationExercise>(m: Pick<MyMachine, "exercises" | "station">, exercises: readonly E[]): E[] {
  const own = new Set(m.exercises.map((e) => e.id));
  const rank = (e: E) => (own.has(e.id) ? 0 : isShared(m.station) && stationOf(e) === m.station ? 1 : 2);
  return exercises.filter((e) => own.has(e.id) || isMachineExercise(e.equipment)).sort((x, y) => rank(x) - rank(y) || (x.name ?? "").localeCompare(y.name ?? "", "pl"));
}

/**
 * The ready machines to propose for these exercises at a gym: those standing there, and those of other branches of the
 * chain, which only may be here too. Without the ones the user already has.
 */
export function readyMachines(
  ready: readonly ReadyMachine[],
  a: { gymId: string; exercises: readonly StationExercise[]; machines: readonly MachineRow[]; gymNames: Record<string, string | undefined> },
): { here: ReadyMachine[]; chain: ReadyMachine[] } {
  const mine = a.machines.filter((m) => m.gymId === a.gymId);
  const nameKey = (name: string) => name.trim().toLowerCase();
  const taken = new Set(mine.map((m) => nameKey(m.name)));
  const free = ready.filter((r) => !mine.some((m) => m.sharedId === r.id) && !taken.has(nameKey(r.name)) && a.exercises.some((e) => machineFits(r, e)));
  const here = free.filter((r) => r.gymId === a.gymId);
  const shown = new Set(here.map((r) => nameKey(r.name)));
  const chain = free.filter((r) => {
    if (r.gymId === a.gymId || shown.has(nameKey(r.name)) || !sameChain(a.gymNames[a.gymId], a.gymNames[r.gymId])) return false;
    shown.add(nameKey(r.name)); // the same machine in many branches is proposed once
    return true;
  });
  return { here, chain };
}
