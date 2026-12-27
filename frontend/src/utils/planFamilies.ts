import type { DayFields, PlanGroup } from "./planDays";

/**
 * Ready plans in variants (#577, ADR 113, 117, fixture `planFamilies.json`): "FBW Kobieta", "FBW Kobieta 2 dni" and
 * "FBW Mężczyzna" are one plan on the "Gotowe" list. Same module in both clients.
 */
export type PlanWho = "Kobieta" | "Mężczyzna";

/** Without the number of days: "FBW Kobieta 2 dni" → "FBW Kobieta". */
export const familyName = (name: string): string => name.replace(/ \d dni$/, "");

/** For whom the name says the plan is; null = the plan is for everyone. */
export const planWho = (name: string): PlanWho | null => (/ (Kobieta|Mężczyzna)$/.exec(familyName(name))?.[1] as PlanWho | undefined) ?? null;

const title = (name: string): string => familyName(name).replace(/ (Kobieta|Mężczyzna)$/, "");

/** Name for the user's own copy: "FBW Kobieta" with 3 days → "FBW 3 dni" (#593); a plan not made for one person keeps its name. */
export const ownPlanName = (name: string, days: number): string => (planWho(name) ? `${title(name)} ${days} ${days === 1 ? "dzień" : "dni"}` : name);

export interface PlanFamily<P extends DayFields> {
  /** Of the base plan (the one without a number of days, a woman's first); stays the same whichever variant is shown. */
  key: string;
  /** "FBW"; with the person when the plan is for one only ("Dół Kobieta"). */
  name: string;
  /** For whom the plan can be switched; one entry or none = nothing to choose. */
  who: PlanWho[];
  /** For women first, then from the fewest days. */
  variants: PlanGroup<P>[];
}

const isBase = (g: { name: string }) => familyName(g.name) === g.name;

/** Built-in plans with their variants together, in the order of the first one of each family; a plan for one person only goes last. */
export function planFamilies<P extends DayFields>(groups: readonly PlanGroup<P>[]): PlanFamily<P>[] {
  const families = new Map<string, PlanGroup<P>[]>();
  for (const g of groups) {
    const id = g.programId ? title(g.name) : g.key;
    families.set(id, [...(families.get(id) ?? []), g]);
  }
  const list = [...families.values()].map((found) => {
    const variants = [...found].sort((a, b) => (planWho(a.name) ?? "").localeCompare(planWho(b.name) ?? "", "pl") || a.days.length - b.days.length);
    const who = [...new Set(variants.flatMap((g) => planWho(g.name) ?? []))];
    const first = variants[0]!;
    const name = variants.length === 1 ? first.name : who.length > 1 ? title(first.name) : familyName(first.name);
    return { key: (variants.find(isBase) ?? first).key, name, who, variants };
  });
  const forOne = (f: PlanFamily<P>) => Number(f.who.length === 1);
  return list.sort((a, b) => forOne(a) - forOne(b));
}

/** The variants for one person, or for the first one the plan has when it is not made for `who`. */
export function whoVariants<P extends DayFields>(family: PlanFamily<P>, who: PlanWho | null): PlanGroup<P>[] {
  const shown = who && family.who.includes(who) ? who : planWho(family.variants[0]!.name);
  return family.variants.filter((g) => planWho(g.name) === shown);
}

/** The variant on the screen: the picked one, else the same number of days for the other person, else the base plan. */
export function shownVariant<P extends DayFields>(family: PlanFamily<P>, who: PlanWho | null, picked: string | undefined): PlanGroup<P> {
  const list = whoVariants(family, who);
  const days = family.variants.find((g) => g.key === picked)?.days.length;
  return list.find((g) => g.key === picked) ?? list.find((g) => g.days.length === days) ?? list.find(isBase) ?? list[0]!;
}

/** "2, 3 lub 4 dni", "3 dni", "1 dzień". */
export function familyDays(variants: readonly { days: readonly unknown[] }[]): string {
  const counts = [...new Set(variants.map((v) => v.days.length))].sort((a, b) => a - b);
  const last = counts.at(-1)!;
  return `${counts.length > 1 ? `${counts.slice(0, -1).join(", ")} lub ` : ""}${last} ${last === 1 ? "dzień" : "dni"}`;
}
