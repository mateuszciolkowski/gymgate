import { Prisma } from "@prisma/client";
import { db } from "../../config/txContext.js";

/** Prisma queries of the coach module (ADR 074). A coach's view never selects e-mail, phone or notes;
 * body weight and gyms only for `findPrivate`, with the trainee's consent (ADR 175). */

const personSelect = { id: true, firstName: true, lastName: true } as const;
const pending = (now: Date) => ({ status: "PENDING", expiresAt: { gt: now } });

export const createInvite = (coachUserId: string, codeHash: string, expiresAt: Date) =>
  db().coachLink.create({ data: { coachUserId, codeHash, expiresAt }, select: { id: true, expiresAt: true } });

/** Expired invitations carry nothing worth keeping. */
export const deleteExpiredInvites = (coachUserId: string, now: Date) =>
  db().coachLink.deleteMany({ where: { coachUserId, status: "PENDING", expiresAt: { lte: now } } });

export const findInvites = (coachUserId: string, now: Date) =>
  db().coachLink.findMany({
    where: { coachUserId, ...pending(now) },
    select: { id: true, expiresAt: true },
    orderBy: { createdAt: "desc" },
  });

export const findInviteByHash = (codeHash: string, now: Date) =>
  db().coachLink.findFirst({
    where: { codeHash, ...pending(now) },
    select: { id: true, coachUserId: true, coach: { select: personSelect } },
  });

/** False when another request took the invitation first. */
export const acceptInvite = async (id: string, clientUserId: string, sharesWeightAndGym: boolean, now: Date): Promise<boolean> => {
  const { count } = await db().coachLink.updateMany({
    where: { id, ...pending(now) },
    data: { status: "ACTIVE", clientUserId, sharesWeightAndGym, acceptedAt: now, codeHash: null },
  });
  return count === 1;
};

export const findLink = (id: string) => db().coachLink.findUnique({ where: { id } });

export const endLink = (id: string, now: Date) =>
  db().coachLink.updateMany({ where: { id, status: "ACTIVE" }, data: { status: "ENDED", endedAt: now } });

export const deleteInvite = (id: string) => db().coachLink.deleteMany({ where: { id, status: "PENDING" } });

export const findCoachOf = (clientUserId: string) =>
  db().coachLink.findFirst({ where: { clientUserId, status: "ACTIVE" }, select: { id: true, sharesWeightAndGym: true, coach: { select: personSelect } } });

/** False when it is not an active link of this trainee. */
export const setSharing = async (id: string, clientUserId: string, sharesWeightAndGym: boolean): Promise<boolean> =>
  (await db().coachLink.updateMany({ where: { id, clientUserId, status: "ACTIVE" }, data: { sharesWeightAndGym } })).count === 1;

export const findActiveLink = (coachUserId: string, clientUserId: string) =>
  db().coachLink.findFirst({
    where: { coachUserId, clientUserId, status: "ACTIVE" },
    select: { id: true, sharesWeightAndGym: true, coach: { select: personSelect } },
  });

export const isCoach = async (userId: string, now: Date): Promise<boolean> =>
  (await db().coachLink.findFirst({
    where: { coachUserId: userId, OR: [{ status: "ACTIVE" }, pending(now)] },
    select: { id: true },
  })) !== null;

export const findClients = (coachUserId: string) =>
  db().coachLink.findMany({
    where: { coachUserId, status: "ACTIVE" },
    select: { id: true, client: { select: { ...personSelect, activePlanKey: true } } },
  });

export const lastWorkouts = (userIds: string[]) =>
  db().workout.groupBy({
    by: ["userId"],
    where: { userId: { in: userIds }, status: "COMPLETED" },
    _max: { workoutDate: true },
  });

export const workoutDatesSince = (userIds: string[], since: Date) =>
  db().workout.findMany({
    where: { userId: { in: userIds }, status: "COMPLETED", workoutDate: { gte: since } },
    select: { userId: true, workoutDate: true },
    orderBy: { workoutDate: "desc" },
  });

/** Completed workouts for the coach: no notes, gym, machine or place, so nothing private can slip in with a new column. */
export const completedWorkouts = (userId: string) =>
  db().workout.findMany({
    where: { userId, status: "COMPLETED" },
    select: {
      id: true,
      status: true,
      workoutName: true,
      workoutDate: true,
      createdAt: true,
      durationSeconds: true,
      items: {
        select: {
          id: true,
          exerciseId: true,
          orderInWorkout: true,
          exercise: { select: { id: true, name: true, equipment: true, muscleGroups: true, primaryMuscleGroups: true, muscles: true, primaryMuscles: true } },
          sets: { select: { id: true, setNumber: true, weight: true, repetitions: true, durationSeconds: true, warmUp: true }, orderBy: { setNumber: "asc" } },
        },
        orderBy: { orderInWorkout: "asc" },
      },
    },
    orderBy: [{ workoutDate: "desc" }, { createdAt: "desc" }],
  });

export const planNames = (userIds: string[]) =>
  db().workoutPlan.findMany({
    where: { creatorUserId: { in: userIds } },
    select: { id: true, creatorUserId: true, name: true, programId: true, programName: true },
  });

export const activePlanKeyOf = async (userId: string): Promise<string | null> =>
  (await db().user.findUniqueOrThrow({ where: { id: userId }, select: { activePlanKey: true } })).activePlanKey;

export const setActivePlan = (userId: string, activePlanKey: string) =>
  db().user.update({ where: { id: userId }, data: { activePlanKey }, select: { id: true } });

/** The rows of one plan of the user, in day order. */
export const planRows = (userId: string, planKey: string) =>
  db().workoutPlan.findMany({
    where: { creatorUserId: userId, OR: [{ programId: planKey }, { id: planKey, programId: null }] },
    include: { items: { include: { exercise: { select: { name: true } } }, orderBy: { orderInPlan: "asc" } } },
    orderBy: [{ dayOrder: "asc" }, { name: "asc" }],
  });

export const otherPlanNames = async (userId: string, exceptIds: string[]): Promise<string[]> =>
  (await db().workoutPlan.findMany({ where: { creatorUserId: userId, id: { notIn: exceptIds } }, select: { name: true } })).map((p) => p.name);

/** Frees the names of the rows being renamed: (creatorUserId, name) is unique, and two days may swap theirs. */
export const parkPlanName = (id: string) => db().workoutPlan.update({ where: { id }, data: { name: id }, select: { id: true } });

export const deletePlans = (ids: string[]) => db().workoutPlan.deleteMany({ where: { id: { in: ids } } });

export const findExercises = (ids: string[]) =>
  db().exercise.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, creatorUserId: true } });

export const createNotice = (data: Prisma.CoachPlanNoticeUncheckedCreateInput) =>
  db().coachPlanNotice.create({ data, select: { id: true } });

export const findUnseenNotices = (clientUserId: string) =>
  db().coachPlanNotice.findMany({
    where: { clientUserId, seenAt: null },
    select: { id: true, coachName: true, planKey: true, planName: true, kind: true, version: true, changes: true, activePlanName: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });

/** Messages of both kinds: their ids never meet. */
export const markSeen = async (clientUserId: string, ids: string[], now: Date) => {
  const unread = { where: { clientUserId, id: { in: ids }, seenAt: null }, data: { seenAt: now } };
  await db().coachPlanNotice.updateMany(unread);
  await db().coachSettingsNotice.updateMany(unread);
};

/** Settings another person may change (ADR 174). The weight log and the gym are in `findPrivate`. */
export const findSettings = (id: string) =>
  db().user.findUniqueOrThrow({ where: { id }, select: { hintSettings: true, trainingSettings: true, weeklyGoals: true, timedExercises: true } });

/** What the coach asks for, per exercise (ADR 177). */
export const findTips = async (id: string) => (await db().user.findUniqueOrThrow({ where: { id }, select: { coachTips: true } })).coachTips;

export const saveTips = (id: string, tips: Prisma.InputJsonObject | null) =>
  db().user.update({ where: { id }, data: { coachTips: tips ?? Prisma.DbNull }, select: { id: true } });

/** The person's gym and weight log, for somebody who may see them (ADR 175). */
export const findPrivate = (id: string) =>
  db().user.findUniqueOrThrow({ where: { id }, select: { bodyWeights: true, defaultGym: { select: { id: true, name: true } } } });

/** Gyms only this person sees; the shared ones are on every device. */
export const ownGyms = (creatorUserId: string) =>
  db().gym.findMany({ where: { creatorUserId }, select: { id: true, name: true, street: true, city: true, latitude: true, longitude: true, website: true }, orderBy: { name: "asc" } });

export const setDefaultGym = (id: string, relation: Prisma.UserUpdateInput) => db().user.update({ where: { id }, data: relation, select: { id: true } });

export const findUnseenSettingsNotices = (clientUserId: string) =>
  db().coachSettingsNotice.findMany({
    where: { clientUserId, seenAt: null },
    select: { id: true, coachName: true, changes: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });

/** This coach's unread messages, the oldest first, removed: one new message takes their place. */
export const takeUnseenSettingsNotices = async (clientUserId: string, coachUserId: string) => {
  const where = { clientUserId, coachUserId, seenAt: null };
  const found = await db().coachSettingsNotice.findMany({ where, select: { changes: true }, orderBy: { createdAt: "asc" } });
  await db().coachSettingsNotice.deleteMany({ where });
  return found;
};

export const createSettingsNotice = (data: Prisma.CoachSettingsNoticeUncheckedCreateInput) =>
  db().coachSettingsNotice.create({ data, select: { id: true } });

/** When a coach last sent this plan's content, per plan key. */
export const lastSends = (clientUserId: string) =>
  db().coachPlanNotice.groupBy({
    by: ["planKey"],
    where: { clientUserId, kind: { in: ["CREATED", "UPDATED"] } },
    _max: { createdAt: true },
  });

export const noticeAfter = async (where: Prisma.CoachPlanNoticeWhereInput, at: Date): Promise<boolean> =>
  (await db().coachPlanNotice.findFirst({ where: { ...where, createdAt: { gt: at } }, select: { id: true } })) !== null;
