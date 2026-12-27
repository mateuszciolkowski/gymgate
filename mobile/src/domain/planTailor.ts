import { ownPlanName } from "./planFamilies";
import { bodyPartOf, exercisePrimaryMuscles } from "./muscles";
import type { FocusPart, PlanAnswers } from "./planMatch";

/** A ready plan fitted to the survey's answers (ADR 115, fixture `planTailor.json`). Same module in both clients. */

interface TailorExercise {
  id: string;
  name: string;
  creatorUserId?: string | null;
  creator?: { id: string } | null;
  muscles?: readonly string[] | null;
  primaryMuscles?: readonly string[] | null;
  muscleGroups: readonly string[];
  primaryMuscleGroups?: readonly string[] | null;
}

export interface TailoredItem {
  exerciseId: string;
  name: string;
  /** Why it is not as in the ready plan: added for a chosen part, or a machine instead of free weights. */
  why?: "focus" | "machine";
}

const PART_OF: Record<string, FocusPart> = { CHEST: "CHEST", BACK: "BACK", SHOULDERS: "SHOULDERS", BICEPS: "ARMS", TRICEPS: "ARMS", ABS: "ABS", GLUTES: "GLUTES", LEGS: "LEGS", CALVES: "CALVES" };

/** Simple exercises for one part, the best first: they add work for it and tire the rest little. */
const EXTRA: Record<FocusPart, readonly string[]> = {
  CHEST: ["Rozpiętki na maszynie", "Krzyżowanie linek wyciągu", "Peck deck (motylek)"],
  BACK: ["Wiosłowanie na maszynie", "Ściąganie drążka wyciągu wąskim chwytem", "Podciąganie na maszynie"],
  SHOULDERS: ["Unoszenie hantli bokiem", "Unoszenie bokiem na wyciągu", "Rozpiętki odwrotne na maszynie"],
  ARMS: ["Uginanie na wyciągu dolnym", "Prostowanie ramion na wyciągu", "Uginanie na modlitewniku", "Dipy na maszynie"],
  ABS: ["Spięcia brzucha na maszynie", "Unoszenie kolan w podporze", "Pallof press na wyciągu"],
  GLUTES: ["Odwodzenie nogi na maszynie", "Kickback na wyciągu", "Glute bridge"],
  LEGS: ["Prostowanie nóg na maszynie", "Uginanie nóg siedząc", "Uginanie nóg leżąc"],
  CALVES: ["Wspięcia na palce siedząc", "Wypychanie łydek na suwnicy", "Wspięcia na palce stojąc"],
};

/** A machine or a cable that works the same muscles, for "Głównie maszyny". */
const ON_MACHINE: Record<string, string> = {
  "Przysiady ze sztangą na plecach": "Hack przysiad",
  "Przysiady bułgarskie": "Przysiad bułgarski na maszynie Smitha",
  "Wykroki z hantlami": "Przysiad bułgarski na maszynie Smitha",
  "Step up": "Prostowanie nóg na maszynie",
  "Martwy ciąg rumuński": "Uginanie nóg leżąc",
  "Martwy ciąg jednonóż": "Uginanie nóg siedząc",
  "Martwy ciąg klasyczny": "Wznosy tułowia na ławce rzymskiej",
  "Wyciskanie sztangi na ławce płaskiej": "Wyciskanie na maszynie skos w dół",
  "Wyciskanie hantli na ławce płaskiej": "Wyciskanie na maszynie skos w dół",
  "Wyciskanie sztangi nad głowę (OHP)": "Wyciskanie nad głowę na maszynie",
  "Wyciskanie hantli nad głowę": "Wyciskanie nad głowę na maszynie",
  "Podciąganie na drążku nachwytem": "Podciąganie na maszynie",
  "Dipy na poręczach": "Dipy na maszynie",
  "Wiosłowanie sztangą": "Wiosłowanie T-bar z podparciem klatki",
  "Wiosłowanie hantlem": "Wiosłowanie na maszynie",
  "Unoszenie hantli bokiem": "Unoszenie bokiem na maszynie",
  "Uginanie sztangi łamanej": "Uginanie na wyciągu dolnym",
  "Uginanie hantli naprzemiennie": "Uginanie na wyciągu dolnym",
  "Francuskie wyciskanie hantli nad głowę": "Wyprosty ramion z linkami wyciągu dolnego nad głową",
};

/** Exercises that fit in the time, three sets each with rests. */
const FITS: Record<NonNullable<PlanAnswers["time"]>, number> = { "45": 5, "60": 7, "90": 9 };
/** Without an answer the plan keeps its length and gets room for what was added. */
const DEFAULT_FITS = 8;
/** Workouts a week that get an extra exercise for one chosen part; for the only chosen part one more. */
const EXTRA_DAYS = 2;

/** `findLastIndex` for the browsers without it. */
function lastIndex<T>(list: readonly T[], match: (item: T, index: number) => boolean): number {
  for (let i = list.length - 1; i >= 0; i--) if (match(list[i]!, i)) return i;
  return -1;
}

/** The days with the exercises to save, in order. `catalog`: the exercises on the device; what is not there is left out. */
export function tailorPlan<E extends TailorExercise>(days: ReadonlyArray<ReadonlyArray<{ exerciseId: string; exercise: { name: string; muscleGroups: readonly string[] } }>>, { time, gear, parts = [] }: PlanAnswers, catalog: readonly E[]): TailoredItem[][] {
  const builtin = catalog.filter((e) => [undefined, null, "1"].includes(e.creator === undefined ? e.creatorUserId : e.creator?.id));
  const byName = new Map(builtin.map((e) => [e.name, e]));
  const byId = new Map(catalog.map((e) => [e.id, e]));
  const names = new Map(days.flat().map((i) => [i.exerciseId, i.exercise]));
  const partsOf = (id: string): FocusPart[] => {
    const e = byId.get(id) ?? names.get(id);
    return e ? [...new Set(exercisePrimaryMuscles(e).flatMap((m) => PART_OF[bodyPartOf(m)] ?? []))] : [];
  };
  const muscles = (id: string) => {
    const e = byId.get(id) ?? names.get(id);
    return e ? exercisePrimaryMuscles(e) : [];
  };

  const plan: TailoredItem[][] = days.map((day) => {
    const has = new Set(day.map((i) => i.exerciseId));
    return day.map(({ exerciseId, exercise }) => {
      const machine = gear === "machines" ? byName.get(ON_MACHINE[exercise.name] ?? "") : undefined;
      if (!machine || has.has(machine.id)) return { exerciseId, name: exercise.name };
      has.add(machine.id);
      return { exerciseId: machine.id, name: machine.name, why: "machine" };
    });
  });

  const limit = time ? FITS[time] : DEFAULT_FITS;
  const wanted = (i: TailoredItem) => partsOf(i.exerciseId).some((p) => parts.includes(p));
  // Room first: with little time the last exercises that no chosen part needs go; the first two carry the workout.
  const room = (day: TailoredItem[], size: number) => {
    while (day.length > size) {
      const i = lastIndex(day, (item, n) => n > 1 && !wanted(item));
      day.splice(i === -1 ? day.length - 1 : i, 1);
    }
  };
  for (const day of plan) room(day, limit);

  const inPlan = new Set(plan.flat().map((i) => i.exerciseId));
  for (const part of parts) {
    const training = plan.filter((day) => day.some((i) => partsOf(i.exerciseId).includes(part)));
    // Where the part is trained anyway; a plan without it gets it in the shortest workouts.
    const targets = [...(training.length > 0 ? training : plan)].sort((a, b) => a.length - b.length).slice(0, parts.length === 1 ? EXTRA_DAYS + 1 : EXTRA_DAYS);
    for (const day of targets) {
      const dayMuscles = new Set(day.flatMap((i) => muscles(i.exerciseId)));
      const options = EXTRA[part].flatMap((name) => byName.get(name) ?? []).filter((e) => !day.some((i) => i.exerciseId === e.id));
      // Best a muscle this workout trains already (triceps after pressing), then an exercise new to the plan.
      const rank = (e: E) => (muscles(e.id).some((m) => dayMuscles.has(m)) ? 0 : 2) + (inPlan.has(e.id) ? 1 : 0);
      const extra = options.sort((a, b) => rank(a) - rank(b))[0];
      if (!extra) continue;
      if (day.length >= limit) {
        const spare = lastIndex(day, (item, n) => n > 1 && !wanted(item));
        if (spare === -1) continue;
        day.splice(spare, 1);
      }
      const after = lastIndex(day, (i) => partsOf(i.exerciseId).includes(part));
      day.splice(after === -1 ? day.length : after + 1, 0, { exerciseId: extra.id, name: extra.name, why: "focus" });
      inPlan.add(extra.id);
    }
  }
  return plan;
}

const PART_FOR: Record<FocusPart, string> = { CHEST: "klatkę", BACK: "plecy", SHOULDERS: "barki", ARMS: "ramiona", ABS: "brzuch", GLUTES: "pośladki", LEGS: "uda", CALVES: "łydki" };

/** "Więcej na pośladki i plecy, trening do 45 minut, maszyny zamiast wolnych ciężarów.", or null when the plan stays as it is. */
export function tailorNote({ time, parts = [] }: PlanAnswers, days: readonly (readonly TailoredItem[])[], original: readonly number[]): string | null {
  const all = days.flat();
  const names = parts.map((p) => PART_FOR[p]);
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} i ${names.at(-1)}` : names[0];
  const notes = [
    list && all.some((i) => i.why === "focus") && `więcej na ${list}`,
    time === "45" && days.some((d, i) => d.length < (original[i] ?? 0)) && "krótsze treningi",
    all.some((i) => i.why === "machine") && "maszyny zamiast wolnych ciężarów",
  ].filter((n): n is string => !!n);
  const text = notes.join(", ");
  return text ? `Dopasowane do Ciebie: ${text}.` : null;
}

/** The changed exercise lists by the ready day's id, to save with the plan; null when nothing changed. */
export function fittedDays(days: readonly { id: string; items: readonly { exerciseId: string }[] }[], tailored: readonly (readonly TailoredItem[])[]): ReadonlyMap<string, string[]> | null {
  const lists = tailored.map((day) => day.map((i) => i.exerciseId));
  const same = days.every((d, i) => d.items.map((x) => x.exerciseId).join() === lists[i]!.join());
  return same ? null : new Map(days.map((d, i) => [d.id, lists[i]!]));
}

/**
 * Where a fitted copy goes: the own plan already holding these very days (a retry), else a new one under a free name,
 * "FBW 3 dni (2)" when "FBW 3 dni" is taken.
 */
export function fittedCopy<P extends { programId?: string | null; programName?: string | null; dayName?: string | null; name?: string; items: readonly { exerciseId: string }[] }>(own: readonly P[], programName: string, days: readonly { id: string; dayName?: string | null }[], fitted: ReadonlyMap<string, string[]>): { programId: string | null; programName: string; have: P[] } {
  const listOf = new Map(days.map((d) => [d.dayName, fitted.get(d.id)!.join()]));
  const base = ownPlanName(programName, days.length);
  const taken = (name: string) => own.some((p) => p.programName === name || p.name?.startsWith(`${name} - `));
  for (const id of new Set(own.flatMap((p) => p.programId ?? []))) {
    const have = own.filter((p) => p.programId === id);
    const name = have[0]!.programName!;
    if ([programName, base].some((n) => name === n || name.startsWith(`${n} `)) && have.every((p) => listOf.get(p.dayName) === p.items.map((i) => i.exerciseId).join())) return { programId: id, programName: name, have };
  }
  let name = base;
  for (let n = 2; taken(name); n++) name = `${base} (${n})`;
  return { programId: null, programName: name, have: [] };
}
