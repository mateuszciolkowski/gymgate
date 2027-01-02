import { and, asc, count, eq } from "drizzle-orm";
import { outbox, syncIssues, workoutItems, workoutSets } from "../db/schema";
import type { Ctx, Db } from "../db/types";
import { applyPull, currentToPull, deleteLocal } from "./apply";
import { polishServerMessage } from "../domain/serverMessages";
import { enqueue, type OutboxEntity } from "./outbox";

export type SyncIssue = typeof syncIssues.$inferSelect;

export function listOpenIssues(db: Db): SyncIssue[] {
  return db.select().from(syncIssues).where(eq(syncIssues.status, "open")).orderBy(asc(syncIssues.id)).all();
}

export function openIssueCount(db: Db): number {
  return db.select({ n: count() }).from(syncIssues).where(eq(syncIssues.status, "open")).get()?.n ?? 0;
}

function requireOpen(tx: Db, issueId: number): SyncIssue {
  const issue = tx.select().from(syncIssues).where(and(eq(syncIssues.id, issueId), eq(syncIssues.status, "open"))).get();
  if (!issue) throw new Error(`No open sync issue ${issueId}`);
  return issue;
}

function close(tx: Db, issue: SyncIssue): void {
  tx.delete(outbox).where(eq(outbox.opId, issue.opId)).run();
  tx.update(syncIssues).set({ status: "resolved" }).where(eq(syncIssues.id, issue.id)).run();
}

/**
 * "Discard local change": drops the rejected op and goes back to the server's version: `current` is restored,
 * and when the server has no such record the local one is deleted (with its cascade and its other unsent ops).
 */
export function discardIssue(db: Db, issueId: number): void {
  db.transaction((tx) => {
    const issue = requireOpen(tx, issueId);
    close(tx, issue);
    const entity = issue.entity as OutboxEntity;
    if (issue.current) {
      applyPull(tx, { cursor: null, hasMore: false, resyncRequired: false, deletes: [], serverTime: "", upserts: currentToPull(entity, JSON.parse(issue.current) as object) });
    } else {
      // The record's own unsent ops and those of its items and sets go with it: without the parent the server would
      // reject each of them as `not_found` and they would come back as new issues. Children are found through the
      // local rows and, for rows already deleted locally, through the parent id in the op payload.
      const gone = new Set([`${entity}:${issue.entityId}`]);
      const items = entity === "workout" ? tx.select({ id: workoutItems.id }).from(workoutItems).where(eq(workoutItems.workoutId, issue.entityId)).all().map((r) => r.id) : entity === "item" ? [issue.entityId] : [];
      for (const itemId of items) {
        gone.add(`item:${itemId}`);
        for (const s of tx.select({ id: workoutSets.id }).from(workoutSets).where(eq(workoutSets.itemId, itemId)).all()) gone.add(`set:${s.id}`);
      }
      deleteLocal(tx, entity, issue.entityId);
      for (const op of tx.select().from(outbox).where(eq(outbox.state, "pending")).orderBy(asc(outbox.seq)).all()) {
        const p = JSON.parse(op.payload) as { workoutId?: string; itemId?: string };
        const parent = op.entity === "item" ? `workout:${p.workoutId}` : op.entity === "set" ? `item:${p.itemId}` : null;
        const key = `${op.entity}:${op.entityId}`;
        if (parent && gone.has(parent)) gone.add(key); // seq order: item.add comes before its sets
        if (gone.has(key)) tx.delete(outbox).where(eq(outbox.seq, op.seq)).run();
      }
    }
  });
}

/**
 * "Retry after edit": queues the rejected operation again under a new opId with `patch` merged into its fields
 * (the user fixed the plan name, ...). The local record is expected to hold the corrected data already.
 */
export function retryIssue(ctx: Ctx, issueId: number, patch: Record<string, unknown> = {}): void {
  ctx.db.transaction((tx) => {
    const issue = requireOpen(tx, issueId);
    const { opId: _o, type: _t, at: _a, ...fields } = JSON.parse(issue.payload) as Record<string, unknown>;
    close(tx, issue);
    enqueue(tx, { opId: ctx.newId(), type: issue.type, at: ctx.now(), entity: issue.entity as OutboxEntity, entityId: issue.entityId, fields: { ...fields, ...patch } });
  });
}

/** Refused changes that exist only on this phone; the ones of a record deleted elsewhere have nothing left to send. */
export const unsentIssueCount = (db: Db): number =>
  groupIssues(listOpenIssues(db)).reduce((n, g) => n + (g.kind === "single" ? g.issues.length : 0), 0);

export interface IssueGroup {
  /** `parentDeleted`: the record was deleted elsewhere (not_found, nothing on the server); several ops collapse into one notice. */
  kind: "parentDeleted" | "single";
  /** workout (also items and sets), exercise, plan, gym (also the default gym), gymMachine or profile (weekly goals, body weight). */
  subject: "workout" | "exercise" | "plan" | "gym" | "gymMachine" | "profile";
  issues: SyncIssue[];
  message: string;
}

const SUBJECT: Record<string, IssueGroup["subject"]> = { workout: "workout", item: "workout", set: "workout", exercise: "exercise", plan: "plan", gym: "gym", gymMachine: "gymMachine" };
/** The `profile` outbox entity carries the default gym, the weekly goals and the body weight: the op type tells them apart. */
const subjectOf = (issue: Pick<SyncIssue, "type" | "entity">): IssueGroup["subject"] =>
  issue.entity === "profile" ? (issue.type === "profile.setDefaultGym" ? "gym" : "profile") : (SUBJECT[issue.entity] ?? "workout");
const DELETED_TEXT: Record<IssueGroup["subject"], string> = {
  workout: "Trening został usunięty na innym urządzeniu",
  exercise: "Ćwiczenie zostało usunięte na innym urządzeniu",
  plan: "Plan został usunięty na innym urządzeniu",
  gym: "Siłownia została usunięta na innym urządzeniu",
  gymMachine: "Maszyna została usunięta na innym urządzeniu",
  profile: "Nie znaleziono konta na serwerze",
};

const isCreate = (type: string) => /\.(create|add)$/.test(type);

/** PLAN 5.5: rejected ops of a record deleted elsewhere become one message, e.g. "...; 3 niewysłane zmiany pominięto".
 * The exercises and sets of a workout the server refused were refused with it: they belong to that one issue (retried
 * together, in order), nothing was deleted anywhere.
 */
export function groupIssues(issues: SyncIssue[]): IssueGroup[] {
  const groups: IssueGroup[] = [];
  const deleted = new Map<IssueGroup["subject"], SyncIssue[]>();
  /** Ids of the records refused when they were created, each with the group that carries them. */
  const refused = new Map<string, IssueGroup>();
  for (const issue of issues) {
    const subject = subjectOf(issue);
    const parent = issue.code === "not_found" ? Object.values(JSON.parse(issue.payload) as Record<string, unknown>).flatMap((v) => (typeof v === "string" ? (refused.get(v) ?? []) : []))[0] : undefined;
    if (parent) {
      parent.issues.push(issue);
      if (isCreate(issue.type)) refused.set(issue.entityId, parent);
      continue;
    }
    if (issue.code === "not_found" && issue.current === null) deleted.set(subject, [...(deleted.get(subject) ?? []), issue]);
    else {
      const group: IssueGroup = { kind: "single", subject, issues: [issue], message: polishServerMessage(issue.error) };
      groups.push(group);
      if (isCreate(issue.type)) refused.set(issue.entityId, group);
    }
  }
  for (const [subject, list] of deleted) {
    const n = list.length;
    const word = n === 1 ? "niewysłana zmiana" : n < 5 ? "niewysłane zmiany" : "niewysłanych zmian";
    groups.push({ kind: "parentDeleted", subject, issues: list, message: `${DELETED_TEXT[subject]}; ${n} ${word} pominięto` });
  }
  return groups;
}

const ACTION = (type: string): string => {
  const verb = type.split(".")[1] ?? "";
  if (verb === "update") return "Aktualizacja";
  if (verb === "delete") return "Usunięcie";
  return "Zapisanie";
};
const OBJECT: Record<string, string> = { workout: "treningu", item: "ćwiczenia w treningu", set: "serii", exercise: "ćwiczenia", plan: "planu", gym: "siłowni", gymMachine: "maszyny" };
const PROFILE_OBJECT: Record<string, string> = { "profile.setDefaultGym": "siłowni domyślnej", "profile.setBodyWeight": "wagi ciała", "profile.setActivePlan": "aktywnego planu", "profile.setExerciseTimed": "sposobu liczenia ćwiczenia", "profile.setHintSettings": "ustawień podpowiedzi", "profile.setTrainingSettings": "ustawień treningu" };
const objectOf = (issue: Pick<SyncIssue, "type" | "entity">): string =>
  issue.entity === "profile" ? (PROFILE_OBJECT[issue.type] ?? "celu tygodniowego") : (OBJECT[issue.entity] ?? "treningu");

/** "{akcja} {obiekt}" line of the rejected-changes banner (PWA SyncFailureBanner wording), e.g. "Aktualizacja planu". */
export const describeIssue = (issue: Pick<SyncIssue, "type" | "entity">): string => `${ACTION(issue.type)} ${objectOf(issue)}`;

/**
 * A rejected `exercise.delete` (the exercise is used in other users' workouts or plans) already removed the local
 * workout items, sets and plan items of that exercise; `current` restores only the exercise row, so after discarding
 * it the caller runs a full snapshot to get the rest back.
 */
export const discardNeedsResync = (issue: Pick<SyncIssue, "type" | "current">): boolean => issue.type === "exercise.delete" && issue.current !== null;
