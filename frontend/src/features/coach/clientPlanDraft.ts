import type { WorkoutPlan } from "@/types";
import { alternativesPayload, draftFromPlan, supersetGroupsPayload, type PlanExerciseItem } from "@/features/plans/planDraft";
import { dayTitle, programVersion, type PlanGroup } from "@/utils/planDays";
import { draftPrefix } from "@/utils/coachDrafts";
import type { PublishBody } from "./coachApi";
import { noticeText, type NoticeText } from "./noticeText";
import { planChanges, type ChangeDay, type PlanChanges } from "./planChanges";

/** What a coach has changed in a trainee's plan and not sent yet (ADR 074). Kept in this browser until it is sent. */

export interface DraftDay {
  /** Stable while editing: the day's id, or a made-up one for a new day. */
  key: string;
  /** null = a new day. */
  id: string | null;
  name: string;
  shortName: string | null;
  optional: boolean;
  items: PlanExerciseItem[];
}

export interface ClientDraft {
  /** The plan's key, or a made-up one for a new plan. */
  key: string;
  /** null = a new plan. */
  planKey: string | null;
  name: string;
  /** A one-day plan: its only day has the plan's name. */
  oneDay: boolean;
  days: DraftDay[];
  /** What was left out of the draft and why, for the coach to read. */
  note?: string;
  /** The plan as the coach loaded it. */
  before: { name: string; version: number; days: ChangeDay[]; base: PublishBody["base"] };
}

type Known = (exerciseId: string) => boolean;

const changeDay = (id: string | null, name: string, optional: boolean, items: PlanExerciseItem[]): ChangeDay => ({
  id,
  name,
  optional,
  exercises: items.map((i) => ({ exerciseId: i.exerciseId, name: i.name, alternatives: i.alternativeExerciseIds ?? [], supersetGroup: i.supersetGroup ?? null })),
});

/** Alternatives may name exercises deleted since: they are dropped on both sides, so they never look like a change. */
const itemsOf = (plan: WorkoutPlan, isKnown: Known): PlanExerciseItem[] =>
  draftFromPlan(plan).items.map((i) => ({ ...i, alternativeExerciseIds: (i.alternativeExerciseIds ?? []).filter(isKnown) }));

export function draftFromGroup(group: PlanGroup<WorkoutPlan>, isKnown: Known): ClientDraft {
  const days = group.days.map((d) => ({ key: d.id, id: d.id, name: dayTitle(d), shortName: d.shortName ?? null, optional: !!d.dayOptional, items: itemsOf(d, isKnown) }));
  return {
    key: group.key,
    planKey: group.key,
    name: group.name,
    oneDay: group.programId === null,
    days,
    before: {
      name: group.name,
      version: programVersion(group.days),
      days: days.map((d) => changeDay(d.id, d.name, d.optional, d.items)),
      base: group.days.map(({ id, updatedAt }) => ({ id, updatedAt })),
    },
  };
}

const asNew = (d: ClientDraft): ClientDraft => ({
  ...d,
  key: crypto.randomUUID(),
  planKey: null,
  days: d.days.map((day) => ({ ...day, id: null })),
  before: { name: "", version: 0, days: [], base: [] },
});

/** "Daj jej mój plan": the coach's plan as a new one for the trainee. */
export const copyAsDraft = (group: PlanGroup<WorkoutPlan>, isKnown: Known, nameOf: (id: string) => string | undefined = () => undefined): ClientDraft =>
  withoutUnknownAlternatives(asNew(draftFromGroup(group, () => true)), isKnown, nameOf);

/** The server refuses alternatives the trainee does not have, and the editor cannot show them: left out, and said so. */
export function withoutUnknownAlternatives(draft: ClientDraft, isKnown: Known, nameOf: (id: string) => string | undefined): ClientDraft {
  const gone = new Set(draft.days.flatMap((d) => d.items.flatMap((i) => i.alternativeExerciseIds ?? [])).filter((id) => !isKnown(id)));
  if (gone.size === 0) return draft;
  const names = [...gone].flatMap((id) => nameOf(id) ?? []);
  return {
    ...draft,
    note: `Bez alternatyw, których ta osoba nie ma${names.length > 0 ? `: ${names.join(", ")}` : ""}`,
    days: draft.days.map((d) => ({ ...d, items: d.items.map((i) => ({ ...i, alternativeExerciseIds: (i.alternativeExerciseIds ?? []).filter(isKnown) })) })),
  };
}

export const newDay = (name: string): DraftDay => ({ key: crypto.randomUUID(), id: null, name, shortName: null, optional: false, items: [] });

export const emptyDraft = (name: string): ClientDraft =>
  asNew({ key: "", planKey: null, name, oneDay: false, days: [], before: { name: "", version: 0, days: [], base: [] } });

/** "Zastąp moją wersją": the coach's days on the plan as it is now; null = the trainee deleted it. */
export function rebaseDraft(draft: ClientDraft, now: PlanGroup<WorkoutPlan> | null, isKnown: Known): ClientDraft {
  if (!now) return { ...asNew(draft), key: draft.key };
  const ids = new Set(now.days.map((d) => d.id));
  return { ...draft, days: draft.days.map((d) => (d.id && !ids.has(d.id) ? { ...d, id: null } : d)), before: draftFromGroup(now, isKnown).before };
}

const dayName = (draft: ClientDraft, day: DraftDay) => (draft.oneDay ? draft.name : day.name).trim();

export const draftChanges = (draft: ClientDraft): PlanChanges =>
  planChanges(draft.before.days, draft.days.map((d) => changeDay(d.id, dayName(draft, d), d.optional, d.items)));

/** The trainee's plan already is what the draft says: an earlier send was saved, only its answer got lost. */
export function isSamePlan(draft: ClientDraft, group: PlanGroup<WorkoutPlan>, isKnown: Known): boolean {
  const now = draftFromGroup(group, isKnown);
  const asDay = (d: ClientDraft, i: number) => changeDay("same", dayName(d, d.days[i]!), d.days[i]!.optional, d.days[i]!.items);
  return (
    now.name === draft.name.trim() &&
    now.oneDay === draft.oneDay &&
    now.days.length === draft.days.length &&
    draft.days.every((_, i) => planChanges([asDay(now, i)], [asDay(draft, i)]).days.length === 0)
  );
}

export function hasChanges(draft: ClientDraft): boolean {
  if (draft.planKey === null) return true;
  const { days, daysReordered } = draftChanges(draft);
  return days.length > 0 || daysReordered || draft.name.trim() !== draft.before.name;
}

/** The message as the trainee will read it. */
export function draftNotice(draft: ClientDraft, activate = false): NoticeText {
  const changes = draftChanges(draft);
  const renamed = draft.planKey !== null && !draft.oneDay && draft.name.trim() !== draft.before.name;
  return noticeText({
    kind: draft.planKey === null ? "CREATED" : "UPDATED",
    planName: draft.name.trim(),
    version: changes.startsVersion ? draft.before.version + 1 : null,
    changes: { ...changes, ...(renamed && { planRenamedFrom: draft.before.name }) },
    activePlanName: activate ? draft.name.trim() : null,
  });
}

/** What the server would refuse, said before sending; null = OK. */
export function draftError(draft: ClientDraft, isKnown: Known): string | null {
  const name = draft.name.trim();
  if (name.length < 3) return "Nazwa planu musi mieć co najmniej 3 znaki";
  if (draft.days.length === 0) return "Dodaj co najmniej jeden dzień";
  const names = draft.days.map((d) => dayName(draft, d));
  if (names.includes("")) return "Podaj nazwę dnia";
  if (new Set(names.map((n) => n.toLocaleLowerCase("pl"))).size !== names.length) return "Nazwy dni nie mogą się powtarzać";
  const empty = draft.days.findIndex((d) => d.items.length === 0);
  if (empty >= 0) return `Dzień „${names[empty]}” nie ma ćwiczeń`;
  const foreign = new Set(draft.days.flatMap((d) => d.items.filter((i) => !isKnown(i.exerciseId)).map((i) => i.name)));
  return foreign.size > 0 ? `Zamień ćwiczenia, których ta osoba nie ma: ${[...foreign].join(", ")}` : null;
}

export const publishBody = (draft: ClientDraft, activate = false): PublishBody => ({
  planKey: draft.planKey,
  name: draft.name.trim(),
  activate,
  base: draft.before.base,
  days: draft.days.map((d) => ({
    id: d.id,
    dayName: draft.oneDay ? null : d.name.trim(),
    shortName: d.shortName,
    dayOptional: d.optional,
    exerciseIds: d.items.map((i) => i.exerciseId),
    alternatives: alternativesPayload(d.items, () => true),
    supersetGroups: supersetGroupsPayload(d.items),
  })),
});

/** False when the browser refused to store it (no space, private mode). */
export function saveDraft(coachId: string, clientId: string, draft: ClientDraft): boolean {
  try {
    localStorage.setItem(draftPrefix(coachId, clientId) + draft.key, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export const discardDraft = (coachId: string, clientId: string, key: string): void => localStorage.removeItem(draftPrefix(coachId, clientId) + key);

export function loadDrafts(coachId: string, clientId: string): ClientDraft[] {
  const start = draftPrefix(coachId, clientId);
  return Object.keys(localStorage)
    .filter((k) => k.startsWith(start))
    .flatMap((k) => {
      try {
        return [JSON.parse(localStorage.getItem(k)!) as ClientDraft];
      } catch {
        return [];
      }
    });
}
