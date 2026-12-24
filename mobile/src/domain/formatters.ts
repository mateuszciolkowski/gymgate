/** "1 h 15 min", "45 min", "1 h"; the same text for every duration in both clients (#478, `shared/parity/duration.json`). */
export function fmtDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Clock of a running workout: "05:09", from an hour on "1:14:23". */
export function fmtTimer(seconds: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(seconds / 3600);
  const rest = `${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
  return h > 0 ? `${h}:${rest}` : rest;
}

export function fmtDate(date: string) {
  const text = new Date(date).toLocaleDateString("pl-PL", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  // Newer ICU versions (Hermes on iOS) put " o " before the time; the PWA's browsers do not.
  return text.replace(" o ", " ");
}

/** Trainings list card date ("12 lis 2026"). */
export function fmtListDate(date: string): string {
  return new Date(date).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" });
}

/** Polish plural (D-17): 1 -> one, 2-4 (except 12-14) -> few, else many. */
export function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (n === 1) return one;
  return mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? few : many;
}

export const setsWord = (n: number): string => plural(n, "seria", "serie", "serii");
export const workoutsWord = (n: number): string => plural(n, "trening", "treningi", "treningów");
export const weeksWord = (n: number): string => plural(n, "tydzień", "tygodnie", "tygodni");
export const exercisesWord = (n: number): string => plural(n, "ćwiczenie", "ćwiczenia", "ćwiczeń");
export const loggedSetsWord = (n: number): string => plural(n, "zalogowana seria", "zalogowane serie", "zalogowanych serii");

/** Chart axis date ("14 sie"). */
export function fmtDayMonth(date: string): string {
  return new Date(date).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
}
