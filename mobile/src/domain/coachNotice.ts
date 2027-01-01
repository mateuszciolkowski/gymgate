import type { SettingsNotice } from "./personSettings";

export interface DayChange {
  name: string;
  kind: "added" | "removed" | "changed";
  renamedFrom: string | null;
  added: string[];
  removed: string[];
  reordered: boolean;
  alternativesChanged: boolean;
  supersetsChanged: boolean;
  optional: boolean | null;
}

export interface CoachNotice {
  id: string;
  coachName: string;
  planKey: string;
  planName: string;
  kind: "CREATED" | "UPDATED" | "DELETED" | "ACTIVATED";
  version: number | null;
  changes: { days: DayChange[]; daysReordered: boolean; startsVersion: boolean; planRenamedFrom?: string };
  activePlanName: string | null;
  createdAt: string;
}

export interface CoachMe {
  /** `weightAndGym`: the consent to weight and gym (ADR 175); absent on an older server. */
  coach: { linkId: string; name: string; weightAndGym?: boolean } | null;
  isCoach: boolean;
  /** Unread, newest first. */
  notices: CoachNotice[];
  /** Changed settings (ADR 174); absent on an older server. */
  settingsNotices?: SettingsNotice[];
}

export interface NoticeText {
  title: string;
  /** `name` is null for a one-day plan, which the title already names. */
  days: { name: string | null; lines: string[] }[];
  notes: string[];
}

const dayName = (d: DayChange, n: Pick<CoachNotice, "kind" | "planName">): string | null => {
  if (d.kind === "removed") return `Usunięty dzień: ${d.name}`;
  // In a new plan every day is new.
  if (d.kind === "added" && n.kind !== "CREATED") return `Nowy dzień: ${d.name}`;
  return d.name === n.planName ? null : d.name;
};

const dayLines = (d: DayChange): string[] => [
  ...(d.renamedFrom ? [`Poprzednia nazwa: ${d.renamedFrom}`] : []),
  ...d.added.map((name) => `+ ${name}`),
  ...d.removed.map((name) => `− ${name}`),
  ...(d.reordered ? ["Nowa kolejność ćwiczeń"] : []),
  ...(d.alternativesChanged ? ["Zmienione alternatywy"] : []),
  ...(d.supersetsChanged ? ["Zmienione superserie"] : []),
  ...(d.optional === null ? [] : [d.optional ? "Teraz to dzień dodatkowy" : "Teraz to zwykły dzień planu"]),
];

/** What a coach's change did, in words (ADR 074). Same as the PWA's: shared/parity/coachChanges.json. */
export function noticeText(n: Pick<CoachNotice, "kind" | "planName" | "version" | "changes" | "activePlanName">): NoticeText {
  const active = n.activePlanName && `Twój aktywny plan to teraz: ${n.activePlanName}`;
  if (n.kind === "ACTIVATED") return { title: active || n.planName, days: [], notes: [] };
  if (n.kind === "DELETED") return { title: `Usunięty plan: ${n.planName}`, days: [], notes: [] };
  const { days, daysReordered, planRenamedFrom } = n.changes;
  return {
    title: n.kind === "CREATED" ? `Nowy plan: ${n.planName}` : n.version ? `${n.planName}: wersja ${n.version}` : n.planName,
    days: days.map((d) => ({ name: dayName(d, n), lines: dayLines(d) })),
    notes: [
      ...(daysReordered ? ["Nowa kolejność dni"] : []),
      // Notices from before `planRenamedFrom` say so only when nothing else changed.
      ...(planRenamedFrom ? [`Poprzednia nazwa planu: ${planRenamedFrom}`] : days.length === 0 && !daysReordered && !active ? ["Nowa nazwa planu"] : []),
      ...(active ? [active] : []),
    ],
  };
}
