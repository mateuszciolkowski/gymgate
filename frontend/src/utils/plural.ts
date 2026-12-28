/** Polish plural (mirrors `plural` in `mobile/src/domain/formatters.ts`): 1 -> one, 2-4 (except 12-14) -> few, else many. */
export function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (n === 1) return one;
  return mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? few : many;
}

export const setsWord = (n: number): string => plural(n, "seria", "serie", "serii");
export const workoutsWord = (n: number): string => plural(n, "trening", "treningi", "treningów");
export const plansWord = (n: number): string => plural(n, "plan", "plany", "planów");
export const exercisesWord = (n: number): string => plural(n, "ćwiczenie", "ćwiczenia", "ćwiczeń");
export const weeksWord = (n: number): string => plural(n, "tydzień", "tygodnie", "tygodni");

/** "dziś", "wczoraj", "N dni temu" for a whole number of days back. */
export const daysAgo = (d: number): string => (d === 0 ? "dziś" : d === 1 ? "wczoraj" : `${d} dni temu`);
