import type { CoachNotice, DayChange } from "./coachApi";

export interface NoticeText {
  title: string;
  /** `name` is null for a one-day plan, which the title already names. */
  days: { name: string | null; lines: string[] }[];
  notes: string[];
}

const dayName = (d: DayChange, n: Pick<CoachNotice, "kind" | "planName">): string | null => {
  if (d.name === n.planName) return null;
  if (d.kind === "removed") return `Usunięty dzień: ${d.name}`;
  // In a new plan every day is new.
  return d.kind === "added" && n.kind !== "CREATED" ? `Nowy dzień: ${d.name}` : d.name;
};

const dayLines = (d: DayChange): string[] => [
  ...(d.renamedFrom ? [`Poprzednia nazwa: ${d.renamedFrom}`] : []),
  ...d.added.map((name) => `+ ${name}`),
  ...d.removed.map((name) => `− ${name}`),
  ...(d.reordered ? ["Nowa kolejność ćwiczeń"] : []),
  ...(d.alternativesChanged ? ["Zmienione zamienniki"] : []),
  ...(d.supersetsChanged ? ["Zmienione superserie"] : []),
  ...(d.optional === null ? [] : [d.optional ? "Teraz to dzień dodatkowy" : "Teraz to zwykły dzień planu"]),
];

/** What a coach's change did, in words (ADR 074). Same as the app's: shared/parity/coachChanges.json. */
export function noticeText(n: Pick<CoachNotice, "kind" | "planName" | "version" | "changes" | "activePlanName">): NoticeText {
  const active = n.activePlanName && `Twój aktywny plan to teraz: ${n.activePlanName}`;
  if (n.kind === "ACTIVATED") return { title: active || n.planName, days: [], notes: [] };
  if (n.kind === "DELETED") return { title: `Usunięty plan: ${n.planName}`, days: [], notes: [] };
  const { days, daysReordered } = n.changes;
  return {
    title: n.kind === "CREATED" ? `Nowy plan: ${n.planName}` : n.version ? `${n.planName}: wersja ${n.version}` : n.planName,
    days: days.map((d) => ({ name: dayName(d, n), lines: dayLines(d) })),
    notes: [
      ...(daysReordered ? ["Nowa kolejność dni"] : []),
      ...(days.length === 0 && !daysReordered && !active ? ["Nowa nazwa planu"] : []),
      ...(active ? [active] : []),
    ],
  };
}
