import { fmtDuration } from "./formatDuration";
import { bigWeight, compareLifted, type ThingId } from "./liftedKg";
import { plural, setsWord } from "./plural";
import type { WorkoutSummary } from "./workoutSummary";

/**
 * The picture of a finished workout to send to someone (#510, ADR 104, ADR 160): what to draw and where, so both clients send the same one.
 * The other client has the same module (`frontend/src/utils/shareCard.ts`, `mobile/src/domain/shareCard.ts`), checked by
 * `shared/parity/shareCard.json`. Always the same dark colours: it is looked at outside the app. No gym and nothing about the person.
 */
const WIDTH = 1080;
const MIN_HEIGHT = 1080;
const MAX_ROWS = 10;
const ROW = 118;
/** Letters of a line of sets that fit next to "Rekord". */
const LINE = 54;
const COLORS = { background: "#0d1512", tile: "#18231f", line: "#24332d", text: "#f1f5f3", muted: "#a3b3ac", accent: "#34d399", record: "#fbbf24" };
/** The shape of `BrandMark`, on a 24 × 24 grid. */
const MARK = "M5 16.62V9.48a7 7 0 0114 0v7.14h-2.15V9.48a4.85 4.85 0 00-9.7 0v7.14zM5 18.67h2.17v2.86H5zM16.83 18.67H19v2.86h-2.17zM4.26 17.23h15.48v.87H4.26zM3.21 14.37h0.55a0.5 0.5 0 010.5 0.5v5.58a0.5 0.5 0 01-0.5 0.5h-0.55a0.5 0.5 0 01-0.5-0.5v-5.58a0.5 0.5 0 010.5-0.5zM20.24 14.37h0.55a0.5 0.5 0 010.5 0.5v5.58a0.5 0.5 0 01-0.5 0.5h-0.55a0.5 0.5 0 01-0.5-0.5v-5.58a0.5 0.5 0 010.5-0.5zM1.45 15.17h0.47a0.45 0.45 0 010.45 0.45v4.11a0.45 0.45 0 01-0.45 0.45h-0.47a0.45 0.45 0 01-0.45-0.45v-4.11a0.45 0.45 0 010.45-0.45zM22.08 15.17h0.47a0.45 0.45 0 010.45 0.45v4.11a0.45 0.45 0 01-0.45 0.45h-0.47a0.45 0.45 0 01-0.45-0.45v-4.11a0.45 0.45 0 010.45-0.45z";

export type ShareShape =
  | { kind: "rect"; x: number; y: number; width: number; height: number; radius: number; fill: string }
  | { kind: "text"; x: number; y: number; size: number; bold: boolean; end: boolean; fill: string; text: string }
  | { kind: "path"; x: number; y: number; scale: number; fill: string; d: string }
  | { kind: "thing"; x: number; y: number; width: number; height: number; thing: ThingId };

export interface SharePicture {
  width: number;
  /** Grows with the number of exercises. */
  height: number;
  shapes: ShareShape[];
}

export interface ShareWorkout {
  name: string;
  /** ISO date of the workout. */
  date: string;
}

const cut = (s: string, max: number): string => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/** Up to two lines of whole sets, so the heaviest one at the end is not lost; what does not fit is cut after a whole set. */
function setLines(line: string): string[] {
  if (line.length <= LINE) return [line];
  const at = (s: string) => Math.max(s.lastIndexOf(", ", LINE - 1), s.lastIndexOf(" · ", LINE - 1));
  const first = line.slice(0, at(line));
  const rest = line.slice(first.length).replace(/^(, | · )/, "");
  return [first, rest.length > LINE ? `${rest.slice(0, at(rest))}…` : rest];
}

export function shareCard(workout: ShareWorkout, summary: Pick<WorkoutSummary, "exercises" | "totals" | "comparisons" | "durationSeconds" | "lifted">): SharePicture {
  const text = (x: number, y: number, size: number, fill: string, content: string, over: { bold?: boolean; end?: boolean } = {}): ShareShape => ({
    kind: "text", x, y, size, bold: over.bold ?? false, end: over.end ?? false, fill, text: content,
  });
  const tile = (x: number, y: number, width: number, height: number): ShareShape => ({ kind: "rect", x, y, width, height, radius: 28, fill: COLORS.tile });
  const done = summary.exercises.filter((e) => e.sets > 0);
  const isRecord = (id: string) => summary.comparisons?.[id]?.record ?? false;
  // Records stay when there are too many exercises; the order is the one of the workout.
  const kept = new Set([...done].sort((a, b) => Number(isRecord(b.exerciseId)) - Number(isRecord(a.exerciseId))).slice(0, MAX_ROWS));
  const rows = done.filter((e) => kept.has(e));
  const more = done.length - rows.length;
  const date = new Date(workout.date).toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" });
  const stats = [["Czas", fmtDuration(summary.durationSeconds)], ["Ćwiczenia", String(done.length)], ["Serie", String(summary.totals.sets)]] as const;

  const shapes: ShareShape[] = [
    { kind: "path", x: 72, y: 58, scale: 2.4, fill: COLORS.accent, d: MARK },
    text(146, 101, 36, COLORS.accent, "GymGate", { bold: true }),
    text(1008, 101, 32, COLORS.muted, date, { end: true }),
    text(72, 214, 60, COLORS.text, cut(workout.name, 28), { bold: true }),
  ];
  let y = 262;
  // Body-weight workouts have no kilograms to show.
  if (summary.lifted > 0) {
    const { thing, text: compared } = compareLifted(summary.lifted, "kg");
    shapes.push(
      tile(72, y, 936, 224),
      text(108, y + 56, 30, COLORS.muted, "Podniesione kilogramy"),
      text(108, y + 134, 76, COLORS.text, bigWeight(summary.lifted, "kg"), { bold: true }),
      text(108, y + 186, 30, COLORS.accent, compared),
      { kind: "thing", x: 736, y: y + 22, width: 240, height: 180, thing },
    );
    y += 248;
  }
  stats.forEach(([label, value], i) => {
    const x = 72 + i * 320;
    shapes.push(tile(x, y, 296, 136), text(x + 28, y + 48, 28, COLORS.muted, label), text(x + 28, y + 106, 48, COLORS.text, value, { bold: true }));
  });
  y += 212;
  rows.forEach((e, i) => {
    const record = isRecord(e.exerciseId);
    const sets = setLines(e.line);
    if (i > 0) shapes.push({ kind: "rect", x: 72, y: y - 52, width: 936, height: 2, radius: 0, fill: COLORS.line });
    shapes.push(
      text(72, y, 36, COLORS.text, cut(e.name, 36), { bold: true }),
      text(1008, y, 30, COLORS.muted, `${e.sets} ${setsWord(e.sets)}`, { end: true }),
      ...sets.map((line, n) => text(72, y + 44 + n * 40, 31, COLORS.accent, line)),
    );
    if (record) shapes.push(text(1008, y + 44, 30, COLORS.record, "Rekord", { bold: true, end: true }));
    y += ROW + (sets.length - 1) * 40;
  });
  if (more > 0) {
    shapes.push(text(72, y, 30, COLORS.muted, `i jeszcze ${more} ${plural(more, "ćwiczenie", "ćwiczenia", "ćwiczeń")}`));
    y += 72;
  }
  const height = Math.max(MIN_HEIGHT, y - 12);
  return { width: WIDTH, height, shapes: [{ kind: "rect", x: 0, y: 0, width: WIDTH, height, radius: 0, fill: COLORS.background }, ...shapes] };
}

/** gymgate-trening-2026-12-26.png */
export const shareFileName = (date: string): string => {
  const d = new Date(date);
  return `gymgate-trening-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.png`;
};
