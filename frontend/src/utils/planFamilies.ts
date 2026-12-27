import type { DayFields, PlanGroup } from "./planDays";

/**
 * Ready plans in variants by days a week (#577, ADR 113, fixture `planFamilies.json`): "FBW Kobieta" and
 * "FBW Kobieta 2 dni" are one plan on the "Gotowe" list. Same module in both clients.
 */
export const familyName = (name: string): string => name.replace(/ \d dni$/, "");

export interface PlanFamily<P extends DayFields> {
  /** Of the base plan, or of the first variant when the base is missing; stays the same whichever variant is shown. */
  key: string;
  name: string;
  /** From the fewest days; one entry = nothing to choose. */
  variants: PlanGroup<P>[];
}

/** Built-in plans with their variants together, in the order of the first one of each family. */
export function planFamilies<P extends DayFields>(groups: readonly PlanGroup<P>[]): PlanFamily<P>[] {
  const families = new Map<string, PlanGroup<P>[]>();
  for (const g of groups) {
    const id = g.programId ? familyName(g.name) : g.key;
    families.set(id, [...(families.get(id) ?? []), g]);
  }
  return [...families.values()].map((variants) => {
    const name = variants.length > 1 ? familyName(variants[0]!.name) : variants[0]!.name;
    const base = variants.find((g) => g.name === name) ?? variants[0]!;
    return { key: base.key, name, variants: [...variants].sort((a, b) => a.days.length - b.days.length) };
  });
}

/** The variant on the screen: the picked one, else the base plan. */
export const shownVariant = <P extends DayFields>(family: PlanFamily<P>, picked: string | undefined): PlanGroup<P> =>
  family.variants.find((g) => g.key === picked) ?? family.variants.find((g) => g.key === family.key)!;

/** "2, 3 lub 4 dni", "3 dni", "1 dzień". */
export function familyDays(variants: readonly { days: readonly unknown[] }[]): string {
  const counts = variants.map((v) => v.days.length);
  const last = counts.at(-1)!;
  return `${counts.length > 1 ? `${counts.slice(0, -1).join(", ")} lub ` : ""}${last} ${last === 1 ? "dzień" : "dni"}`;
}
