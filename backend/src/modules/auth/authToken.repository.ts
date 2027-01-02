import prisma from "../../config/database.js";

/** Prisma queries for one-time e-mail tokens and the credential updates they guard. No business rules here. */

export type AuthTokenType = "PASSWORD_RESET" | "EMAIL_CHANGE";

/** A new token replaces every older one of the same type for that user. */
export const replaceToken = (
  userId: string,
  type: AuthTokenType,
  data: { tokenHash: string; expiresAt: Date; newEmail?: string },
) =>
  prisma.$transaction([
    prisma.authToken.deleteMany({ where: { userId, type } }),
    prisma.authToken.create({ data: { userId, type, ...data } }),
  ]);

/** Marks a valid token as used and returns it; null when unknown, expired or already used (atomic). */
export const consumeToken = async (tokenHash: string, type: AuthTokenType, now: Date) => {
  const { count } = await prisma.authToken.updateMany({
    where: { tokenHash, type, usedAt: null, expiresAt: { gt: now } },
    data: { usedAt: now },
  });
  return count === 1 ? prisma.authToken.findUnique({ where: { tokenHash } }) : null;
};

/**
 * New password hash + session revocation in one transaction: bumps `tokenVersion` (kills every
 * access JWT), revokes refresh tokens (except the caller's own family, when given) and drops
 * every pending e-mailed link: a change of address asked for by whoever knew the old password must not survive it.
 */
export const setPasswordAndRevokeSessions = async (
  userId: string,
  passwordHash: string,
  keepFamilyId: string | null,
  now: Date,
) => {
  const [user] = await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { password: passwordHash, tokenVersion: { increment: 1 } } }),
    prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null, ...(keepFamilyId ? { familyId: { not: keepFamilyId } } : {}) },
      data: { revokedAt: now },
    }),
    prisma.authToken.deleteMany({ where: { userId } }),
  ]);
  return user;
};

export const findRefreshFamily = async (userId: string, tokenHash: string) =>
  (await prisma.refreshToken.findFirst({ where: { userId, tokenHash, revokedAt: null }, select: { familyId: true } }))
    ?.familyId ?? null;
