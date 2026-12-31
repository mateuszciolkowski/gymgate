import type { Prisma } from "@prisma/client";
import prisma from "../../config/database.js";
import { db } from "../../config/txContext.js";

/** Row shape of both clients (REST and sync pull). */
export const machineSelect = { id: true, userId: true, gymId: true, name: true, ordinary: true, station: true, exerciseIds: true, thumb: true, brand: true, sharedId: true, createdAt: true, updatedAt: true } as const;

export const findByUser = (userId: string, withOrdinary: boolean) =>
  db().gymMachine.findMany({ where: { userId, ...(!withOrdinary && { ordinary: false }) }, select: machineSelect, orderBy: { createdAt: "asc" } });

export const findById = (id: string) => db().gymMachine.findUnique({ where: { id }, select: machineSelect });

export const create = (data: Prisma.GymMachineUncheckedCreateInput) => db().gymMachine.create({ data, select: machineSelect });

export const update = (id: string, data: Prisma.GymMachineUncheckedUpdateInput) =>
  db().gymMachine.update({ where: { id }, data, select: machineSelect });

export const remove = (id: string) => db().gymMachine.delete({ where: { id }, select: { id: true } });

const photoSelect = { image: true, updatedAt: true } as const;

export const findPhoto = (machineId: string) => db().gymMachinePhoto.findUnique({ where: { machineId }, select: photoSelect });

export const countPhotos = (userId: string) => db().gymMachinePhoto.count({ where: { machine: { userId } } });

/** The photo and its list picture change together. */
export const savePhoto = (id: string, image: string, thumb: string) =>
  db().gymMachine.update({ where: { id }, data: { thumb, photo: { upsert: { create: { image }, update: { image } } } }, select: machineSelect });

/** Shared by the list of ready machines and the admin panel; never the full photo. */
export const sharedSelect = { id: true, gymId: true, name: true, brand: true, station: true, exerciseIds: true, thumb: true, _count: { select: { machines: true } } } as const;

/** Ready machines of the gym and of gyms whose name begins the same; the clients keep those of one chain (`sameChain`). */
export const findShared = (gymId: string, nameStart: string, take: number) =>
  db().sharedMachine.findMany({
    where: { gym: { creatorUserId: null, OR: [{ id: gymId }, { name: { startsWith: nameStart, mode: "insensitive" } }] } },
    select: sharedSelect,
    orderBy: [{ machines: { _count: "desc" } }, { createdAt: "asc" }],
    take,
  });

/** The same maker's ready machines at any public gym, for one piece of equipment (ADR 169). */
export const findByBrand = (brand: string, station: string | undefined, take: number) =>
  db().sharedMachine.findMany({
    where: { brand: { equals: brand, mode: "insensitive" }, gym: { creatorUserId: null }, ...(station && { OR: [{ station }, { exerciseIds: { isEmpty: false } }] }) },
    select: sharedSelect,
    orderBy: [{ machines: { _count: "desc" } }, { createdAt: "asc" }],
    take,
  });

export const findSharedThumb = (id: string) => db().sharedMachine.findUnique({ where: { id }, select: { id: true, thumb: true } });

export const findSharedPhoto = (id: string) => db().sharedMachine.findUnique({ where: { id }, select: photoSelect });

export const removePhoto = (id: string) =>
  prisma.$transaction(async (tx) => {
    await tx.gymMachinePhoto.deleteMany({ where: { machineId: id } });
    return tx.gymMachine.update({ where: { id }, data: { thumb: null, sharedId: null }, select: machineSelect });
  });
