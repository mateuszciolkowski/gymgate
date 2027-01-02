import { createHash, randomInt, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from "../../common/errors.js";
import { isGlobalCreatorId } from "../../config/constants.js";
import { runInUserTx } from "../../config/txContext.js";
import { ExerciseService } from "../exercise/exercise.service.js";
import { PlanService } from "../plan/plan.service.js";
import * as repo from "./coach.repository.js";
import type { PublishDto } from "./coach.schema.js";
import { planChanges, type ChangeDay, type PlanChanges } from "./planChanges.js";

/**
 * Coach and trainee (ADR 074). Plans stay the trainee's own rows, so every write here runs in the trainee's locked
 * transaction (the one sync push uses) after checking the link inside it.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const INVITE_MS = 7 * DAY_MS;
const MAX_INVITES = 20;
const CODE_LENGTH = 8;
/** No look-alikes (0/O, 1/I/L), so a code can be read out loud. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

const planService = new PlanService();
const exerciseService = new ExerciseService();

const hashOf = (code: string) => createHash("sha256").update(code).digest("hex");
export const nameOf = (person: { firstName: string; lastName: string }) => `${person.firstName} ${person.lastName}`;

// ---- link ---------------------------------------------------------------------------

export const createInvite = async (coachId: string) => {
  const now = new Date();
  await repo.deleteExpiredInvites(coachId, now);
  if ((await repo.findInvites(coachId, now)).length >= MAX_INVITES) {
    throw new BadRequestError("Masz już dużo nieprzyjętych zaproszeń. Anuluj któreś i spróbuj ponownie");
  }
  const code = Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return { ...(await repo.createInvite(coachId, hashOf(code), new Date(now.getTime() + INVITE_MS))), code };
};

/** One answer for an unknown, used and expired code. */
const inviteOf = async (code: string, userId: string) => {
  const invite = await repo.findInviteByHash(hashOf(code), new Date());
  if (!invite) throw new NotFoundError("Kod jest nieprawidłowy lub wygasł");
  if (invite.coachUserId === userId) throw new BadRequestError("To Twój własny kod. Wyślij go podopiecznemu");
  return invite;
};

export const previewInvite = async (code: string, userId: string) => ({ coachName: nameOf((await inviteOf(code, userId)).coach) });

export const acceptInvite = (code: string, userId: string, weightAndGym = false) =>
  runInUserTx(userId, async () => {
    const invite = await inviteOf(code, userId);
    if (await repo.findCoachOf(userId)) throw new ConflictError("Masz już trenera. Najpierw zakończ współpracę");
    if (!(await repo.acceptInvite(invite.id, userId, weightAndGym, new Date()))) throw new NotFoundError("Kod jest nieprawidłowy lub wygasł");
    return { coachName: nameOf(invite.coach) };
  });

/** The trainee gives or takes back the consent to weight and gym (ADR 175). In the locked transaction: a change of the coach waits or comes first. */
export const setSharing = (id: string, userId: string, weightAndGym: boolean) =>
  runInUserTx(userId, async () => {
    if (!(await repo.setSharing(id, userId, weightAndGym))) throw new NotFoundError("Nie znaleziono współpracy");
  });

/** Either side ends an active link; the coach also cancels an invitation. */
export const removeLink = async (id: string, userId: string) => {
  const link = await repo.findLink(id);
  if (!link || (link.coachUserId !== userId && link.clientUserId !== userId)) throw new NotFoundError("Nie znaleziono współpracy");
  if (!link.clientUserId) {
    await repo.deleteInvite(id);
    // Accepted between the read and the delete: end it, that is what the coach asked for.
    await repo.endLink(id, new Date());
    return;
  }
  const clientId = link.clientUserId;
  await runInUserTx(clientId, async () => {
    // Only the end of a cooperation: an old link must not take away what the present coach sent.
    if ((await repo.endLink(id, new Date())).count > 0) await repo.saveTips(clientId, null);
  });
};

export const requireClient = async (coachId: string, clientId: string) => {
  const link = await repo.findActiveLink(coachId, clientId);
  if (!link) throw new ForbiddenError("Ta osoba nie jest Twoim podopiecznym");
  return link;
};

export const getMe = async (userId: string) => {
  const [link, isCoach, notices, settingsNotices] = await Promise.all([
    repo.findCoachOf(userId),
    repo.isCoach(userId, new Date()),
    repo.findUnseenNotices(userId),
    repo.findUnseenSettingsNotices(userId),
  ]);
  return { coach: link && { linkId: link.id, name: nameOf(link.coach), weightAndGym: link.sharesWeightAndGym }, isCoach, notices, settingsNotices };
};

export const markSeen = async (userId: string, ids: string[]) => {
  await repo.markSeen(userId, ids, new Date());
};

// ---- the coach's view ---------------------------------------------------------------

export const listClients = async (coachId: string) => {
  const now = new Date();
  const [links, invites] = await Promise.all([repo.findClients(coachId), repo.findInvites(coachId, now)]);
  const people = links.flatMap(({ id, client }) => (client ? [{ linkId: id, client }] : []));
  const ids = people.map((p) => p.client.id);
  const [last, recent, plans] = await Promise.all([
    repo.lastWorkouts(ids),
    repo.workoutDatesSince(ids, new Date(now.getTime() - 8 * DAY_MS)),
    repo.planNames(ids),
  ]);
  const clients = people.map(({ linkId, client }) => {
    const active = plans.find((p) => p.creatorUserId === client.id && (p.programId ?? p.id) === client.activePlanKey);
    return {
      linkId,
      userId: client.id,
      firstName: client.firstName,
      lastName: client.lastName,
      lastWorkoutAt: last.find((w) => w.userId === client.id)?._max.workoutDate ?? null,
      /** Completed workouts of the last 8 days: the client counts its own calendar week. */
      recentWorkouts: recent.filter((w) => w.userId === client.id).map((w) => w.workoutDate),
      activePlanName: active ? (active.programName ?? active.name) : null,
    };
  });
  clients.sort((a, b) => (a.lastWorkoutAt?.getTime() ?? 0) - (b.lastWorkoutAt?.getTime() ?? 0));
  return { clients, invites };
};

export const getClientWorkouts = async (coachId: string, clientId: string) => {
  await requireClient(coachId, clientId);
  return { workouts: await repo.completedWorkouts(clientId) };
};

export const getClientPlans = async (coachId: string, clientId: string) => {
  await requireClient(coachId, clientId);
  return plansForEditor(clientId);
};

/** What the editor needs; the caller has checked who asks (a coach here, an admin in the admin module). */
export const plansForEditor = async (clientId: string) => {
  const [plans, activePlanKey, visible, sends] = await Promise.all([
    planService.getAllPlans("mine", clientId),
    repo.activePlanKeyOf(clientId),
    exerciseService.getAllExercises({ userId: clientId }),
    repo.lastSends(clientId),
  ]);
  const changedByClient: Record<string, Date> = {};
  for (const { planKey, _max } of sends) {
    const latest = Math.max(0, ...plans.filter((p) => (p.programId ?? p.id) === planKey).map((p) => p.updatedAt.getTime()));
    if (_max.createdAt && latest > _max.createdAt.getTime()) changedByClient[planKey] = new Date(latest);
  }
  return { plans, activePlanKey, exercises: visible.filter((e) => e.creatorUserId === clientId), changedByClient };
};

// ---- writes -------------------------------------------------------------------------

export interface PlanChangeRecord {
  kind: "CREATED" | "UPDATED" | "ACTIVATED" | "DELETED";
  planName: string;
  before: ChangeDay[];
  after: ChangeDay[];
}

/** Who changes someone's plan: a linked coach, or an admin (ADR 108). Both run inside the trainee's transaction. */
export interface PlanEditor {
  /** Throws when they may not; `name` signs the notice. */
  authorize: () => Promise<{ id: string; name: string }>;
  record?: (change: PlanChangeRecord) => Promise<unknown>;
}

const asCoach = (coachId: string, clientId: string): PlanEditor => ({
  authorize: async () => {
    const { coach } = await requireClient(coachId, clientId);
    return { id: coach.id, name: nameOf(coach) };
  },
});

type Row = Awaited<ReturnType<typeof repo.planRows>>[number];

const planNameOf = (rows: Row[]) => rows[0]!.programName ?? rows[0]!.name;

/** `known`: exercises that still exist. A deleted one stays in the stored alternatives; dropping it is no change of the coach. */
const changeDayOf = (row: Row, known: ReadonlySet<string>): ChangeDay => ({
  id: row.id,
  name: (row.programId && row.dayName) || row.name,
  optional: row.dayOptional,
  exercises: row.items.map((i) => ({
    exerciseId: i.exerciseId,
    name: i.exercise.name,
    alternatives: i.alternativeExerciseIds.filter((id) => known.has(id)),
    supersetGroup: i.supersetGroup,
  })),
});

const sameRows = (rows: Row[], base: PublishDto["base"]) => {
  const loaded = new Map(base.map((b) => [b.id, b.updatedAt.getTime()]));
  return rows.length === loaded.size && rows.every((r) => loaded.get(r.id) === r.updatedAt.getTime());
};

/** Names of the exercises, all of them shared ones or the trainee's own: never the coach's private ones. */
const exerciseNames = async (days: PublishDto["days"], clientId: string) => {
  const ids = [...new Set(days.flatMap((d) => [...d.exerciseIds, ...Object.values(d.alternatives).flat()]))];
  const found = await repo.findExercises(ids);
  const usable = found.filter((e) => isGlobalCreatorId(e.creatorUserId) || e.creatorUserId === clientId);
  if (usable.length !== ids.length) throw new BadRequestError("Plan zawiera ćwiczenia, których ta osoba nie ma");
  return new Map(usable.map((e) => [e.id, e.name]));
};

const NO_CHANGES: PlanChanges = { days: [], daysReordered: false, startsVersion: false };

const daysOf = async (rows: Row[]): Promise<ChangeDay[]> => {
  const stored = await repo.findExercises([...new Set(rows.flatMap((r) => r.items.flatMap((i) => i.alternativeExerciseIds)))]);
  const known = new Set(stored.map((x) => x.id));
  return rows.map((r) => changeDayOf(r, known));
};

export const publishPlan = (coachId: string, clientId: string, dto: PublishDto) => publishPlanAs(asCoach(coachId, clientId), clientId, dto);

export const publishPlanAs = (editor: PlanEditor, clientId: string, dto: PublishDto) =>
  runInUserTx(clientId, async () => {
    const author = await editor.authorize();
    const rows = dto.planKey === null ? [] : await repo.planRows(clientId, dto.planKey);
    if (dto.planKey !== null && rows.length === 0) throw new NotFoundError("Nie znaleziono planu");
    if (!sameRows(rows, dto.base)) throw new ConflictError("Plan zmienił się w trakcie edycji");

    const oneDay = dto.days[0]!.dayName === null;
    if (rows.length > 0 && oneDay !== (rows[0]!.programId === null)) {
      throw new BadRequestError("Plan jednodniowy nie może zmienić się w plan z dniami ani odwrotnie");
    }
    const byId = new Map(rows.map((r) => [r.id, r]));
    if (dto.days.some((d) => d.id !== null && !byId.has(d.id))) throw new BadRequestError("Dzień nie należy do tego planu");

    const days = dto.days.map((d) => ({ ...d, name: oneDay ? dto.name : `${dto.name} - ${d.dayName}` }));
    if (days.some((d) => d.name.length > 100)) throw new BadRequestError("Nazwa planu z nazwą dnia jest za długa");
    const taken = new Set(await repo.otherPlanNames(clientId, rows.map((r) => r.id)));
    if (days.some((d) => taken.has(d.name))) throw new BadRequestError("Ta osoba ma już plan o tej nazwie");
    const names = await exerciseNames(dto.days, clientId);

    const before = await daysOf(rows);
    const after = days.map((d) => ({
      id: d.id,
      name: d.dayName ?? dto.name,
      optional: d.dayOptional,
      exercises: d.exerciseIds.map((id) => ({
        exerciseId: id,
        name: names.get(id)!,
        alternatives: d.alternatives[id] ?? [],
        supersetGroup: d.supersetGroups[id] ?? null,
      })),
    }));
    const changes = planChanges(before, after);
    const activates = dto.activate && (dto.planKey === null || (await repo.activePlanKeyOf(clientId)) !== dto.planKey);
    const renamed = rows.length > 0 && planNameOf(rows) !== dto.name;
    if (changes.days.length === 0 && !changes.daysReordered && !renamed && !activates) throw new BadRequestError("Nic się nie zmieniło");

    // One version for the whole plan (ADR 069). It starts before the new exercises are written, so the previous
    // version keeps the old ones.
    const current = Math.max(0, ...rows.map((r) => r.currentVersion));
    const target = changes.startsVersion ? current + 1 : current;
    const programId = oneDay ? null : (rows[0]?.programId ?? randomUUID());
    const raise = async (id: string, from: number) => {
      for (let v = from; v < target; v++) await planService.startNewVersion(id, clientId);
    };

    const kept = new Set(days.map((d) => d.id));
    await repo.deletePlans(rows.filter((r) => !kept.has(r.id)).map((r) => r.id));
    // Before the names are parked: starting a version may save the previous one, with the name the plan has then.
    for (const d of days) if (d.id) await raise(d.id, byId.get(d.id)!.currentVersion);
    for (const d of days) if (d.id && byId.get(d.id)!.name !== d.name) await repo.parkPlanName(d.id);

    let planKey = dto.planKey ?? programId;
    for (const [dayOrder, d] of days.entries()) {
      const fields = {
        name: d.name,
        exerciseIds: d.exerciseIds,
        alternatives: Object.fromEntries(d.exerciseIds.map((id) => [id, d.alternatives[id] ?? []])),
        supersetGroups: d.supersetGroups,
        ...(!oneDay && { programId, programName: dto.name, dayName: d.dayName, dayOrder }),
        dayOptional: d.dayOptional,
      };
      if (d.id) {
        await planService.updatePlan(d.id, fields, clientId);
      } else {
        const created = await planService.createPlan({ ...fields, isPublic: false, shortName: d.shortName }, clientId);
        await raise(created.id, 1);
        planKey ??= created.id;
      }
    }
    if (activates) await repo.setActivePlan(clientId, planKey!);

    const version = changes.startsVersion ? target : null;
    const kind = dto.planKey === null ? "CREATED" : "UPDATED";
    const notice = await repo.createNotice({
      clientUserId: clientId,
      coachUserId: author.id,
      coachName: author.name,
      planKey: planKey!,
      planName: dto.name,
      kind,
      version,
      changes: { ...changes, ...(renamed && !oneDay && { planRenamedFrom: planNameOf(rows) }) } as unknown as Prisma.InputJsonValue,
      activePlanName: activates ? dto.name : null,
      createdAt: new Date(),
    });
    await editor.record?.({ kind, planName: dto.name, before, after });
    return { planKey: planKey!, version, noticeId: notice.id };
  });

/** A notice about the plan as a whole: made active or deleted. */
const wholePlanNotice = (author: { id: string; name: string }, clientId: string, planKey: string, planName: string, kind: "ACTIVATED" | "DELETED") =>
  repo.createNotice({
    clientUserId: clientId,
    coachUserId: author.id,
    coachName: author.name,
    planKey,
    planName,
    kind,
    changes: NO_CHANGES as unknown as Prisma.InputJsonValue,
    activePlanName: kind === "ACTIVATED" ? planName : null,
    createdAt: new Date(),
  });

export const setActivePlan = (coachId: string, clientId: string, planKey: string) => setActivePlanAs(asCoach(coachId, clientId), clientId, planKey);

export const setActivePlanAs = (editor: PlanEditor, clientId: string, planKey: string) =>
  runInUserTx(clientId, async () => {
    const author = await editor.authorize();
    const rows = await repo.planRows(clientId, planKey);
    if (rows.length === 0) throw new NotFoundError("Nie znaleziono planu");
    if ((await repo.activePlanKeyOf(clientId)) !== planKey) {
      await repo.setActivePlan(clientId, planKey);
      await wholePlanNotice(author, clientId, planKey, planNameOf(rows), "ACTIVATED");
      const days = await daysOf(rows);
      await editor.record?.({ kind: "ACTIVATED", planName: planNameOf(rows), before: days, after: days });
    }
    return { planKey };
  });

export const deletePlan = (coachId: string, clientId: string, planKey: string) => deletePlanAs(asCoach(coachId, clientId), clientId, planKey);

export const deletePlanAs = (editor: PlanEditor, clientId: string, planKey: string) =>
  runInUserTx(clientId, async () => {
    const author = await editor.authorize();
    const rows = await repo.planRows(clientId, planKey);
    if (rows.length === 0) throw new NotFoundError("Nie znaleziono planu");
    if ((await repo.activePlanKeyOf(clientId)) === planKey) {
      throw new ConflictError("To aktywny plan. Najpierw ustaw tej osobie inny");
    }
    const before = await daysOf(rows);
    await repo.deletePlans(rows.map((r) => r.id));
    await wholePlanNotice(author, clientId, planKey, planNameOf(rows), "DELETED");
    await editor.record?.({ kind: "DELETED", planName: planNameOf(rows), before, after: [] });
  });

// ---- sync ---------------------------------------------------------------------------

/**
 * True when a coach or an admin sent something after the trainee's offline change at `at`, so the late change must not undo it.
 * Accounts whose plans nobody else changed have no notices, so nothing changes for them.
 */
export const coachSentAfter = {
  /** The plan's content (an edit or a new version). */
  plan: (clientUserId: string, planKey: string, at: Date) =>
    repo.noticeAfter({ clientUserId, planKey, kind: { in: ["CREATED", "UPDATED"] } }, at),
  /** Anything about it: a deletion or a day added offline loses also to "active plan" and to the coach's deletion. */
  anything: (clientUserId: string, planKey: string, at: Date) => repo.noticeAfter({ clientUserId, planKey }, at),
  activePlan: (clientUserId: string, at: Date) => repo.noticeAfter({ clientUserId, activePlanName: { not: null } }, at),
};
