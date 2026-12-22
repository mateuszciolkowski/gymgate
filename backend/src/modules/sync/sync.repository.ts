import { db } from "../../config/txContext.js";
import type { Prisma } from "@prisma/client";
import { photosByStage } from "../../common/photoOrder.js";
import { findVisible as findVisibleGyms } from "../gym/gym.repository.js";
import { findProfile } from "./sync.pull.repository.js";

/** Prisma queries for the push pipeline. No business rules here. */

export const findOperation = (opId: string) => db().syncOperation.findUnique({ where: { opId } });

// skipDuplicates: a concurrent writer of the same opId is serialized by the user lock,
// but this keeps the insert harmless if it ever is not.
export const saveOperation = (data: Prisma.SyncOperationUncheckedCreateInput) =>
  db().syncOperation.createMany({ data: [data], skipDuplicates: true });

export const findWorkoutHead = (id: string) =>
  db().workout.findUnique({
    where: { id },
    select: { id: true, userId: true, status: true, createdAt: true, updatedAt: true },
  });

export const findItemHead = (id: string) =>
  db().workoutItem.findUnique({
    where: { id },
    select: { id: true, updatedAt: true, workout: { select: { userId: true } } },
  });

export const findSetHead = (id: string) =>
  db().workoutSet.findUnique({
    where: { id },
    select: { id: true, updatedAt: true, item: { select: { workout: { select: { userId: true } } } } },
  });

export const findExerciseHead = (id: string) =>
  db().exercise.findUnique({ where: { id }, select: { id: true, creatorUserId: true, updatedAt: true } });

export const findPlanHead = (id: string) =>
  db().workoutPlan.findUnique({
    where: { id },
    select: { id: true, creatorUserId: true, isPublic: true, updatedAt: true, programId: true },
  });

/**
 * Sends the plan's workouts to the user's devices again although they did not change: a device that deleted the plan has
 * cleared their link to it. Their updatedAt stays, so queued offline edits of them still win.
 */
export const resendPlanWorkouts = (userId: string, planId: string) =>
  db().$executeRaw`INSERT INTO "sync_changes" ("scopeUserId", "entity", "entityId")
    SELECT "userId", 'workout', "id" FROM "workouts" WHERE "userId" = ${userId} AND "workoutPlanId" = ${planId}`;

export const planKeyExists = async (key: string): Promise<boolean> =>
  (await db().workoutPlan.findFirst({ where: { OR: [{ programId: key }, { id: key }] }, select: { id: true } })) !== null;

export const updateUser = (id: string, data: Prisma.UserUpdateInput) =>
  db().user.update({ where: { id }, data, select: { id: true } });

export const CURRENT_ENTITIES = ["workout", "item", "set", "exercise", "plan", "gym", "gymMachine", "profile"] as const;
export type CurrentEntity = (typeof CURRENT_ENTITIES)[number];

/** Current server state of a record as the user may see it; null when absent or not visible. */
export const findCurrent = async (
  entity: CurrentEntity,
  id: string,
  userId: string,
): Promise<unknown> => {
  switch (entity) {
    case "workout":
      return db().workout.findFirst({ where: { id, userId }, include: { items: { include: { sets: true } } } });
    case "item":
      return db().workoutItem.findFirst({ where: { id, workout: { userId } }, include: { sets: true } });
    case "set":
      return db().workoutSet.findFirst({ where: { id, item: { workout: { userId } } } });
    case "exercise":
      return db().exercise.findFirst({
        where: { id, OR: [{ creatorUserId: null }, { creatorUserId: "1" }, { creatorUserId: userId }] },
        include: { photos: photosByStage },
      });
    case "plan":
      return db().workoutPlan.findFirst({
        where: { id, OR: [{ creatorUserId: userId }, { creatorUserId: null }, { isPublic: true }] },
        include: { items: { orderBy: { orderInPlan: "asc" } } },
      });
    case "gym":
      return (await findVisibleGyms(userId, [id]))[0] ?? null;
    case "gymMachine":
      return db().gymMachine.findFirst({ where: { id, userId } });
    case "profile":
      return id === userId ? findProfile(userId) : null;
  }
};
