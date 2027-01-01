import type { Prisma } from "@prisma/client";
import { db } from "../../config/txContext.js";

/** Prisma queries of the admin panel (ADR 107). Never selects the password, phone, body weight or notes. */

const personSelect = { id: true, firstName: true, lastName: true, email: true, isAdmin: true, activePlanKey: true, deletionRequestedAt: true } as const;

/** How long one "Zobacz jak ta osoba" lasts. */
export const VIEW_MS = 60 * 60 * 1000;

/** Every word has to be in the name or the e-mail, so "anna kow" finds Anna Kowalska. */
export const matchesWords = (words: string[]): Prisma.UserWhereInput => ({
  AND: words.map((word): Prisma.UserWhereInput => {
    // Prisma leaves % and _ as wildcards.
    const contains = { contains: word.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
    return { OR: [{ firstName: contains }, { lastName: contains }, { email: contains }] };
  }),
});

export const findUsers = (words: string[], take: number) =>
  db().user.findMany({
    where: matchesWords(words),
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

/** This admin's entries of one kind about a person since `date`, the oldest first, removed: one new entry takes their place. */
export const takeLogSince = async (adminUserId: string, subjectUserId: string, action: string, date: Date) => {
  const where = { adminUserId, subjectUserId, action, createdAt: { gt: date } };
  const found = await db().adminLog.findMany({ where, select: { details: true }, orderBy: { createdAt: "asc" } });
  await db().adminLog.deleteMany({ where });
  return found;
};

export const loggedSince = async (adminUserId: string, subjectUserId: string, date: Date, action?: string): Promise<boolean> =>
  (await db().adminLog.findFirst({ where: { adminUserId, subjectUserId, createdAt: { gt: date }, ...(action && { action }) }, select: { id: true } })) !== null;

/** `endSessions`: every PWA token and every app session of the person stops working. */
export const updateAccount = async (id: string, data: Pick<Prisma.UserUpdateInput, "firstName" | "lastName" | "deletionRequestedAt">, endSessions = false) => {
  await db().user.update({ where: { id }, data: { ...data, ...(endSessions && { tokenVersion: { increment: 1 } }) }, select: { id: true } });
  if (endSessions) await db().refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
};

export const dropLogBefore = (date: Date) => db().adminLog.deleteMany({ where: { createdAt: { lt: date } } });

export const findLog = (take: number) => db().adminLog.findMany({ orderBy: [{ createdAt: "desc" }, { id: "asc" }], take });

export const namesOf = (ids: string[]) =>
  db().user.findMany({ where: { id: { in: ids } }, select: { id: true, firstName: true, lastName: true } });
