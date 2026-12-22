import { randomUUID } from "expo-crypto";
import Storage from "expo-sqlite/kv-store";
import { noticeText, type NoticeText } from "@/domain/coachNotice";
import { planChanges, type ChangeDay, type PlanChanges } from "@/domain/planChanges";
import { dayTitle, programVersion, type PlanGroup } from "@/domain/planDays";
import { draftFromPlan, type PlanExerciseItem } from "@/domain/planDraft";
import type { WorkoutPlan } from "@/domain/types";
import { draftAlternatives, draftSupersetGroups } from "@/features/plans/draftStore";
import type { PublishBody } from "./coachApi";

/** What a coach has changed in a trainee's plan and not sent yet (ADR 074, PWA clientPlanDraft). Kept on this phone until it is sent. */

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

/** Exercise id to name: everything the trainee can use. */
export type Known = ReadonlyMap<string, string>;

const changeDay = (id: string | null, name: string, optional: boolean, items: PlanExerciseItem[]): ChangeDay => ({
  id,
  name,
  optional,
  exercises: items.map((i) => ({ exerciseId: i.exerciseId, name: i.name, alternatives: (i.alternatives ?? []).map((a) => a.id), supersetGroup: i.supersetGroup ?? null })),
});

/** Alternatives may name exercises deleted since: they are dropped on both sides, so they never look like a change. */
function itemsOf(plan: WorkoutPlan, names: Known): PlanExerciseItem[] {
  const alternatives = new Map(plan.items.map((i) => [i.exerciseId, i.alternativeExerciseIds ?? []]));
  return draftFromPlan(plan).items.map((i) => ({
    ...i,
    alternatives: (alternatives.get(i.exerciseId) ?? []).flatMap((id) => (names.has(id) ? [{ id, name: names.get(id)! }] : [])),
  }));
}

export function draftFromGroup(group: PlanGroup<WorkoutPlan>, names: Known): ClientDraft {
  const days = group.days.map((d) => ({ key: d.id, id: d.id, name: dayTitle(d), shortName: d.shortName ?? null, optional: !!d.dayOptional, items: itemsOf(d, names) }));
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
  key: randomUUID(),
  planKey: null,
  days: d.days.map((day) => ({ ...day, id: null })),
  before: { name: "", version: 0, days: [], base: [] },
});

/** "Użyj mojego planu": the coach's plan as a new one for the trainee. `own`: names of the exercises the coach has. */
export const copyAsDraft = (group: PlanGroup<WorkoutPlan>, known: Known, own: Known): ClientDraft =>
  withoutUnknownAlternatives(asNew(draftFromGroup(group, own)), known);

/** The server refuses alternatives the trainee does not have: left out, and said so. */
export function withoutUnknownAlternatives(draft: ClientDraft, known: Known): ClientDraft {
  const gone = new Map(draft.days.flatMap((d) => d.items.flatMap((i) => i.alternatives ?? [])).filter((a) => !known.has(a.id)).map((a) => [a.id, a.name]));
  if (gone.size === 0) return draft;
  return {
    ...draft,
    note: `Bez alternatyw, których ta osoba nie ma: ${[...gone.values()].join(", ")}`,
    days: draft.days.map((d) => ({ ...d, items: d.items.map((i) => ({ ...i, alternatives: (i.alternatives ?? []).filter((a) => known.has(a.id)) })) })),
  };
}

export const newDay = (): DraftDay => ({ key: randomUUID(), id: null, name: "", shortName: null, optional: false, items: [] });

export const emptyDraft = (name: string): ClientDraft =>
  asNew({ key: "", planKey: null, name, oneDay: false, days: [], before: { name: "", version: 0, days: [], base: [] } });

/** "Zastąp moją wersją": the coach's days on the plan as it is now; null = the trainee deleted it. */
export function rebaseDraft(draft: ClientDraft, now: PlanGroup<WorkoutPlan> | null, known: Known): ClientDraft {
  if (!now) return { ...asNew(draft), key: draft.key };
  const ids = new Set(now.days.map((d) => d.id));
  return { ...draft, days: draft.days.map((d) => (d.id && !ids.has(d.id) ? { ...d, id: null } : d)), before: draftFromGroup(now, known).before };
}

const dayName = (draft: ClientDraft, day: DraftDay) => (draft.oneDay ? draft.name : day.name).trim();

export const draftChanges = (draft: ClientDraft): PlanChanges =>
  planChanges(draft.before.days, draft.days.map((d) => changeDay(d.id, dayName(draft, d), d.optional, d.items)));

/** The trainee's plan already is what the draft says: an earlier send was saved, only its answer got lost. */
export function isSamePlan(draft: ClientDraft, group: PlanGroup<WorkoutPlan>, known: Known): boolean {
  const now = draftFromGroup(group, known);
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
export function draftError(draft: ClientDraft, known: Known): string | null {
  if (draft.name.trim().length < 3) return "Nazwa planu musi mieć co najmniej 3 znaki";
  if (draft.days.length === 0) return "Dodaj co najmniej jeden dzień";
  const names = draft.days.map((d) => dayName(draft, d));
  if (names.includes("")) return "Podaj nazwę dnia";
  if (new Set(names.map((n) => n.toLocaleLowerCase("pl"))).size !== names.length) return "Nazwy dni nie mogą się powtarzać";
  const empty = draft.days.findIndex((d) => d.items.length === 0);
  if (empty >= 0) return `Dzień „${names[empty]}” nie ma ćwiczeń`;
  const foreign = new Set(draft.days.flatMap((d) => d.items.filter((i) => !known.has(i.exerciseId)).map((i) => i.name)));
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
    alternatives: draftAlternatives(d),
    supersetGroups: draftSupersetGroups(d),
  })),
});

const ofCoach = (coachId: string) => `gymgate_coach_draft:${coachId}:`;
const prefix = (coachId: string, clientId: string) => `${ofCoach(coachId)}${clientId}:`;

/** Drops this coach's drafts for everybody else: people who ended the cooperation, or all of them with the account. Never throws. */
export function keepDraftsOf(coachId: string, clientIds: readonly string[]): void {
  try {
    for (const key of Storage.getAllKeysSync()) {
      if (key.startsWith(ofCoach(coachId)) && !clientIds.some((id) => key.startsWith(prefix(coachId, id)))) Storage.removeItemSync(key);
    }
  } catch {
    // Tidying up must not fail the list or the account's deletion; the next visit to the list tries again.
  }
}

/** False when the phone refused to store it (no space). */
export function saveDraft(coachId: string, clientId: string, draft: ClientDraft): boolean {
  try {
    Storage.setItemSync(prefix(coachId, clientId) + draft.key, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export const discardDraft = (coachId: string, clientId: string, key: string): void => void Storage.removeItemSync(prefix(coachId, clientId) + key);

export function loadDrafts(coachId: string, clientId: string): ClientDraft[] {
  const start = prefix(coachId, clientId);
  return Storage.getAllKeysSync()
    .filter((k) => k.startsWith(start))
    .flatMap((k) => {
      try {
        return [JSON.parse(Storage.getItemSync(k)!) as ClientDraft];
      } catch {
        return [];
      }
    });
}
