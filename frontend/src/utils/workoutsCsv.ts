import { formatNumber } from "./numberFormat";
import { localDayString } from "./workoutDates";

/* Ported 1:1 to the app (`mobile/src/domain/workoutsCsv.ts`); both run `shared/parity/workoutsCsv.json`. */

/** Separator and header Excel in Polish opens without an import dialog (comma is the decimal mark there). */
export const CSV_SEPARATOR = ";";
export const CSV_HEADER = ["Data", "Trening", "Ćwiczenie", "Seria", "Ciężar (kg)", "Powtórzenia", "Notatki ćwiczenia", "Notatki treningu", "Czas (s)"];

interface CsvWorkout {
  workoutDate: string;
  status: string;
  workoutName?: string | null;
  workoutNotes?: string | null;
  items: Array<{ notes?: string | null; exercise: { name: string }; sets: Array<{ setNumber: number; weight: string; repetitions: number; durationSeconds?: number | null; warmUp?: boolean | null }> }>;
}

/**
 * Text starting with = + - @ tab or CR would run as a formula in Excel (names can come from other users' public plans),
 * so it gets a leading ' and quotes; plain numbers such as a weight of -5 stay numbers.
 */
const cell = (value: string | number | null | undefined): string => {
  const raw = value == null ? "" : String(value);
  const text = /^[=+\-@\t\r]/.test(raw) && !/^-?\d+(,\d+)?$/.test(raw) ? `'${raw}` : raw;
  return text !== raw || /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/**
 * CSV of the finished workouts (#210), oldest first: one row per set, an exercise without sets gets one row with
 * empty set columns, a workout without exercises one row with the workout only. Weights use the decimal comma. A timed set (ADR 128)
 * has its seconds in the last column and no repetitions.
 */
export function workoutsCsv(workouts: CsvWorkout[], timeZone?: string): string {
  const rows: Array<Array<string | number | null | undefined>> = [CSV_HEADER];
  const done = workouts.filter((w) => w.status === "COMPLETED").sort((a, b) => a.workoutDate.localeCompare(b.workoutDate));
  for (const w of done) {
    const day = localDayString(new Date(w.workoutDate), timeZone);
    const name = w.workoutName || "Trening";
    if (w.items.length === 0) rows.push([day, name, "", "", "", "", "", w.workoutNotes, ""]);
    for (const item of w.items) {
      const base = [day, name, item.exercise.name];
      if (item.sets.length === 0) rows.push([...base, "", "", "", item.notes, w.workoutNotes, ""]);
      // Numbered by place: the stored number has gaps after a deleted set. A warm-up (ADR 154) is "R" and takes no number.
      let n = 0;
      for (const s of [...item.sets].sort((a, b) => a.setNumber - b.setNumber)) rows.push([...base, s.warmUp ? "R" : ++n, formatNumber(s.weight), s.durationSeconds == null ? s.repetitions : "", item.notes, w.workoutNotes, s.durationSeconds]);
    }
  }
  return rows.map((r) => r.map(cell).join(CSV_SEPARATOR)).join("\r\n") + "\r\n";
}

/** File name with the local day of the export: gymgate-treningi-2026-12-12.csv. */
export const csvFileName = (now: Date, timeZone?: string): string => `gymgate-treningi-${localDayString(now, timeZone)}.csv`;

/** Saves the CSV as a file (#210). The BOM makes Excel read the Polish letters as UTF-8. */
export function downloadWorkoutsCsv(workouts: CsvWorkout[], now = new Date()): void {
  const url = URL.createObjectURL(new Blob(["\uFEFF" + workoutsCsv(workouts)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = csvFileName(now);
  a.click();
  URL.revokeObjectURL(url);
}
