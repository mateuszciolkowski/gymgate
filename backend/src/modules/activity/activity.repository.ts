import type { Prisma } from "@prisma/client";
import prisma from "../../config/database.js";
import type { About, Table } from "./activity.actions.js";

/** Prisma queries of the activity journal (ADR 140). Outside any request transaction: the journal never blocks a change. */

const person = { firstName: true, lastName: true } as const;
const exercise = { select: { name: true } } as const;

const NAMES: Record<Table, (ids: string[]) => Promise<[id: string, name: string | null][]>> = {
  workout: async (ids) => (await prisma.workout.findMany({ where: { id: { in: ids } }, select: { id: true, workoutName: true } })).map((r) => [r.id, r.workoutName]),
  item: async (ids) => (await prisma.workoutItem.findMany({ where: { id: { in: ids } }, select: { id: true, exercise } })).map((r) => [r.id, r.exercise.name]),
  set: async (ids) => (await prisma.workoutSet.findMany({ where: { id: { in: ids } }, select: { id: true, item: { select: { exercise } } } })).map((r) => [r.id, r.item.exercise.name]),
  exercise: async (ids) => (await prisma.exercise.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((r) => [r.id, r.name]),
  // A plan's key is its id or, for a plan with days, the id they share.
  plan: async (ids) =>
    (await prisma.workoutPlan.findMany({ where: { OR: [{ id: { in: ids } }, { programId: { in: ids } }] }, select: { id: true, name: true, programId: true, programName: true } })).flatMap((r) => [
      [r.id, r.name] as [string, string],
      ...(r.programId ? [[r.programId, r.programName ?? r.name] as [string, string]] : []),
    ]),
  gym: async (ids) => (await prisma.gym.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((r) => [r.id, r.name]),
  gymMachine: async (ids) => (await prisma.gymMachine.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((r) => [r.id, r.name]),
  user: async (ids) => (await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, ...person } })).map((r) => [r.id, `${r.firstName} ${r.lastName}`.trim()]),
};

export const nameKey = (about: About) => `${about.table}:${about.id}`;

/** Names of the records, one query for each kind of record. */
export const findNames = async (records: About[]): Promise<Map<string, string>> => {
  const names = new Map<string, string>();
  const tables = [...new Set(records.map((r) => r.table))];
  await Promise.all(
    tables.map(async (table) => {
      const ids = [...new Set(records.filter((r) => r.table === table).map((r) => r.id))];
      for (const [id, name] of await NAMES[table](ids)) if (name) names.set(nameKey({ table, id }), name);
    }),
  );
  return names;
};

export const addActivities = (data: Prisma.ActivityLogCreateManyInput[]) => prisma.activityLog.createMany({ data });

export const openedSince = async (userId: string, client: string, date: Date): Promise<boolean> =>
  (await prisma.activityLog.findFirst({ where: { userId, client, at: { gt: date } }, select: { id: true } })) !== null;

export const dropActivitiesBefore = (date: Date) => prisma.activityLog.deleteMany({ where: { at: { lt: date } } });

export const findActivities = (where: Prisma.ActivityLogWhereInput, take: number, after?: string) =>
  prisma.activityLog.findMany({
    where,
    orderBy: [{ at: "desc" }, { id: "desc" }],
    take,
    ...(after && { cursor: { id: after }, skip: 1 }),
    select: { id: true, action: true, client: true, details: true, at: true, user: { select: { id: true, ...person } } },
  });
