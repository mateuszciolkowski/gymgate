import type { Prisma } from "@prisma/client";
import { db } from "../../config/txContext.js";

/** Prisma queries of the coach module (ADR 074). A coach's view never selects e-mail, phone, weight, gyms or notes. */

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
export const acceptInvite = async (id: string, clientUserId: string, now: Date): Promise<boolean> => {
  const { count } = await db().coachLink.updateMany({
    where: { id, ...pending(now) },
    data: { status: "ACTIVE", clientUserId, acceptedAt: now, codeHash: null },
  });
  return count === 1;
};

export const findLink = (id: string) => db().coachLink.findUnique({ where: { id } });

export const endLink = (id: string, now: Date) =>
  db().coachLink.updateMany({ where: { id, status: "ACTIVE" }, data: { status: "ENDED", endedAt: now } });

export const deleteInvite = (id: string) => db().coachLink.deleteMany({ where: { id, status: "PENDING" } });

export const findCoachOf = (clientUserId: string) =>
  db().coachLink.findFirst({ where: { clientUserId, status: "ACTIVE" }, select: { id: true, coach: { select: personSelect } } });

export const findActiveLink = (coachUserId: string, clientUserId: string) =>
  db().coachLink.findFirst({
    where: { coachUserId, clientUserId, status: "ACTIVE" },
    select: { id: true, coach: { select: personSelect } },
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

/** For the coach's week count, so without workouts outside the weekly goal (ADR 125). */
export const workoutDatesSince = (userIds: string[], since: Date) =>
  db().workout.findMany({
    where: { userId: { in: userIds }, status: "COMPLETED", outsideGoal: false, workoutDate: { gte: since } },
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
      outsideGoal: true,
      items: {
        select: {
          id: true,
          exerciseId: true,
          orderInWorkout: true,
          exercise: { select: { id: true, name: true, equipment: true, muscleGroups: true, primaryMuscleGroups: true, muscles: true, primaryMuscles: true } },
          sets: { select: { id: true, setNumber: true, weight: true, repetitions: true }, orderBy: { setNumber: "asc" } },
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

export const markSeen = (clientUserId: string, ids: string[], now: Date) =>
  db().coachPlanNotice.updateMany({ where: { clientUserId, id: { in: ids }, seenAt: null }, data: { seenAt: now } });

/** When a coach last sent this plan's content, per plan key. */
export const lastSends = (clientUserId: string) =>
  db().coachPlanNotice.groupBy({
    by: ["planKey"],
    where: { clientUserId, kind: { in: ["CREATED", "UPDATED"] } },
    _max: { createdAt: true },
  });

export const noticeAfter = async (where: Prisma.CoachPlanNoticeWhereInput, at: Date): Promise<boolean> =>
  (await db().coachPlanNotice.findFirst({ where: { ...where, createdAt: { gt: at } }, select: { id: true } })) !== null;
