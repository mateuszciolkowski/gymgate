import { fmtDuration } from "./formatDuration";
import { plural } from "./plural";
import { recordText, type WorkoutSummary } from "./workoutSummary";

/**
 * The picture of a finished workout to send to someone (#510, ADR 104): what to draw and where, so both clients send the same one.
 * The other client has the same module (`frontend/src/utils/shareCard.ts`, `mobile/src/domain/shareCard.ts`), checked by
 * `shared/parity/shareCard.json`. Always the same dark colours: it is looked at outside the app. No gym and nothing about the person.
 */
export const SHARE_CARD = { width: 1080, height: 1350 } as const;
const MAX_ROWS = 7;
const COLORS = { background: "#0d1512", tile: "#18231f", text: "#f1f5f3", muted: "#a3b3ac", accent: "#34d399", record: "#fbbf24" };

export type ShareShape =
  | { kind: "rect"; x: number; y: number; width: number; height: number; radius: number; fill: string }
  | { kind: "text"; x: number; y: number; size: number; bold: boolean; end: boolean; fill: string; text: string };

export interface ShareWorkout {
  name: string;
  /** ISO date of the workout. */
  date: string;
}

const cut = (s: string, max: number): string => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

export function shareCard(workout: ShareWorkout, summary: Pick<WorkoutSummary, "exercises" | "totals" | "comparisons" | "durationSeconds">): ShareShape[] {
  const text = (x: number, y: number, size: number, fill: string, content: string, over: { bold?: boolean; end?: boolean } = {}): ShareShape => ({
    kind: "text", x, y, size, bold: over.bold ?? false, end: over.end ?? false, fill, text: content,
  });
  const done = summary.exercises.filter((e) => e.sets > 0);
  const isRecord = (id: string) => summary.comparisons?.[id]?.record ?? false;
  // Records stay when there are too many exercises; the order is the one of the workout.
  const kept = new Set([...done].sort((a, b) => Number(isRecord(b.exerciseId)) - Number(isRecord(a.exerciseId))).slice(0, MAX_ROWS));
  const rows = done.filter((e) => kept.has(e));
  const more = done.length - rows.length;
  const date = new Date(workout.date).toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" });
  const stats = [["Czas", fmtDuration(summary.durationSeconds)], ["Ćwiczenia", String(done.length)], ["Serie", String(summary.totals.sets)]] as const;

  return [
    { kind: "rect", x: 0, y: 0, width: SHARE_CARD.width, height: SHARE_CARD.height, radius: 0, fill: COLORS.background },
    text(72, 118, 34, COLORS.accent, "GymGate", { bold: true }),
    text(72, 210, 60, COLORS.text, cut(workout.name, 28), { bold: true }),
    text(72, 268, 34, COLORS.muted, date),
    ...stats.flatMap(([label, value], i): ShareShape[] => [
      { kind: "rect", x: 72 + i * 320, y: 318, width: 296, height: 150, radius: 24, fill: COLORS.tile },
      text(100 + i * 320, 368, 28, COLORS.muted, label),
      text(100 + i * 320, 434, 48, COLORS.text, value, { bold: true }),
    ]),
    ...rows.flatMap((e, i): ShareShape[] => {
      const y = 560 + i * 96;
      const record = isRecord(e.exerciseId);
      const best = recordText({ exerciseId: e.exerciseId, weight: e.bestWeight ?? 0, reps: e.bestReps ?? 0, seconds: e.bestSeconds });
      return [
        text(72, y, 36, COLORS.text, cut(e.name, 33)),
        ...(record ? [text(72, y + 34, 24, COLORS.record, "Rekord", { bold: true })] : []),
        text(1008, y, 38, record ? COLORS.record : COLORS.accent, best, { bold: true, end: true }),
      ];
    }),
    ...(more > 0 ? [text(72, 560 + rows.length * 96, 30, COLORS.muted, `i jeszcze ${more} ${plural(more, "ćwiczenie", "ćwiczenia", "ćwiczeń")}`)] : []),
  ];
}

/** gymgate-trening-2026-12-26.png */
export const shareFileName = (date: string): string => {
  const d = new Date(date);
  return `gymgate-trening-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.png`;
};
