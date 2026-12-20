import type { Prisma } from "@prisma/client";
import { db } from "../../config/txContext.js";

/** Row shape of both clients (REST and sync pull). */
export const machineSelect = { id: true, userId: true, gymId: true, name: true, createdAt: true, updatedAt: true } as const;

export const findByUser = (userId: string) =>
  db().gymMachine.findMany({ where: { userId }, select: machineSelect, orderBy: { createdAt: "asc" } });

export const findById = (id: string) => db().gymMachine.findUnique({ where: { id }, select: machineSelect });

export const create = (data: Prisma.GymMachineUncheckedCreateInput) => db().gymMachine.create({ data, select: machineSelect });

export const update = (id: string, data: Prisma.GymMachineUncheckedUpdateInput) =>
  db().gymMachine.update({ where: { id }, data, select: machineSelect });

export const remove = (id: string) => db().gymMachine.delete({ where: { id }, select: { id: true } });
