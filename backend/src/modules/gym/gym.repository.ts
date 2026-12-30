import type { Prisma } from "@prisma/client";
import { db } from "../../config/txContext.js";

/** Row shape of both clients (REST and sync pull). `osmId` stays on the server. */
export const gymSelect = {
  id: true, name: true, street: true, city: true, latitude: true, longitude: true, website: true,
  creatorUserId: true, createdAt: true, updatedAt: true,
} as const;

export const visibleGym = (userId: string): Prisma.GymWhereInput => ({
  OR: [{ creatorUserId: null }, { creatorUserId: userId }],
});

export const findVisible = (userId: string, ids?: string[]) =>
  db().gym.findMany({
    where: { AND: [visibleGym(userId), ...(ids ? [{ id: { in: ids } }] : [])] },
    select: gymSelect,
    orderBy: { id: "asc" },
  });

export const findById = (id: string) => db().gym.findUnique({ where: { id }, select: gymSelect });

export const create = (data: Prisma.GymUncheckedCreateInput) => db().gym.create({ data, select: gymSelect });

export const update = (id: string, data: Prisma.GymUncheckedUpdateInput) =>
  db().gym.update({ where: { id }, data, select: gymSelect });

/** Deleting a gym also deletes the machines and own photos people keep under it. */
export const isUsedByOthers = async (id: string, userId: string): Promise<boolean> => {
  const others = { some: { userId: { not: userId } } };
  return (await db().gym.count({ where: { id, OR: [{ workouts: others }, { machines: others }, { gymPhotos: others }, { defaultUsers: { some: { id: { not: userId } } } }] } })) > 0;
};

export const remove = (id: string) => db().gym.delete({ where: { id }, select: { id: true } });
