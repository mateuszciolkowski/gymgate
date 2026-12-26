import type { Prisma } from "@prisma/client";
import { db } from "../../config/txContext.js";

/** Prisma queries of the admin panel (ADR 107). Never selects the password, phone, body weight or notes. */

const personSelect = { id: true, firstName: true, lastName: true, email: true, isAdmin: true, activePlanKey: true } as const;

/** Every word has to be in the name or the e-mail, so "anna kow" finds Anna Kowalska. */
export const findUsers = (words: string[], take: number) =>
  db().user.findMany({
    where: {
      AND: words.map((word): Prisma.UserWhereInput => {
        // Prisma leaves % and _ as wildcards.
        const contains = { contains: word.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
        return { OR: [{ firstName: contains }, { lastName: contains }, { email: contains }] };
      }),
    },
    select: personSelect,
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }, { id: "asc" }],
    take,
  });

export const findUser = (id: string) => db().user.findUnique({ where: { id }, select: personSelect });

export const workoutTotals = (userIds: string[]) =>
  db().workout.groupBy({
    by: ["userId"],
    where: { userId: { in: userIds }, status: "COMPLETED" },
    _max: { workoutDate: true },
    _count: { _all: true },
  });

export const addLog = (adminUserId: string, subjectUserId: string, action: string, details?: Prisma.InputJsonValue) =>
  db().adminLog.create({ data: { adminUserId, subjectUserId, action, ...(details !== undefined && { details }) }, select: { id: true } });

export const loggedSince = async (adminUserId: string, subjectUserId: string, date: Date): Promise<boolean> =>
  (await db().adminLog.findFirst({ where: { adminUserId, subjectUserId, createdAt: { gt: date } }, select: { id: true } })) !== null;

export const dropLogBefore = (date: Date) => db().adminLog.deleteMany({ where: { createdAt: { lt: date } } });

export const findLog = (take: number) => db().adminLog.findMany({ orderBy: [{ createdAt: "desc" }, { id: "asc" }], take });

export const namesOf = (ids: string[]) =>
  db().user.findMany({ where: { id: { in: ids } }, select: { id: true, firstName: true, lastName: true } });
