import { BUILT_IN_USER_ID } from "../../config/constants.js";
import { db } from "../../config/txContext.js";
import { sharedSelect } from "../gym-machine/gymMachine.repository.js";

/** Prisma queries of the machines in the admin panel (ADR 167). Never selects weights or results. */

const gym = { select: { id: true, name: true, street: true, city: true } } as const;
const sharedRow = { ...sharedSelect, gym } as const;

/** Picked from a ready machine of another gym (ADR 169): this gym may still need its own. */
const findFromElsewhere = async () =>
  (await db().$queryRaw<{ id: string }[]>`
    SELECT m.id FROM gym_machines m JOIN shared_machines s ON s.id = m."sharedId"
    WHERE s."gymId" <> m."gymId"
      AND NOT EXISTS (SELECT 1 FROM shared_machines h WHERE h."gymId" = m."gymId" AND lower(h.name) = lower(m.name))`).map((m) => m.id);

/** People's machines at public gyms that are not shared there yet, the most used first. A row that does not say what it is for (older than ADR 165) would show at every exercise. */
export const findOffered = async (take: number) =>
  db().gymMachine.findMany({
    where: { gym: { creatorUserId: null }, AND: [{ OR: [{ sharedId: null }, { id: { in: await findFromElsewhere() } }] }, { OR: [{ station: { not: null } }, { exerciseIds: { isEmpty: false } }] }] },
    select: { id: true, name: true, brand: true, station: true, thumb: true, createdAt: true, gym, _count: { select: { items: true } } },
    orderBy: [{ items: { _count: "desc" } }, { createdAt: "desc" }, { id: "asc" }],
    take,
  });

export const findAllShared = () => db().sharedMachine.findMany({ select: sharedRow, orderBy: [{ machines: { _count: "desc" } }, { createdAt: "desc" }, { id: "asc" }] });

export const findMachine = (id: string) =>
  db().gymMachine.findUnique({ where: { id }, include: { gym: { select: { creatorUserId: true } }, photo: { select: { image: true } }, shared: { select: { gymId: true, image: true } } } });

export const findShared = (id: string) => db().sharedMachine.findUnique({ where: { id }, select: { ...sharedRow, image: true } });

/** Of these exercises, the ones everybody has. */
export const findSharedExercises = async (ids: string[]) =>
  (await db().exercise.findMany({ where: { id: { in: ids }, OR: [{ creatorUserId: null }, { creatorUserId: BUILT_IN_USER_ID }] }, select: { id: true } })).map((e) => e.id);

/** The copy, and the link that keeps it from being proposed to its author, or to others here who picked the same one of another gym. */
export const share = async (machineId: string, from: string | null, data: { gymId: string; name: string; brand?: string | null | undefined; station: string | null; exerciseIds: string[]; thumb: string | null; image: string | null }) => {
  const shared = await db().sharedMachine.create({ data: { ...data, brand: data.brand ?? null }, select: { id: true } });
  await db().gymMachine.update({ where: { id: machineId }, data: { sharedId: shared.id }, select: { id: true } });
  if (from) await db().gymMachine.updateMany({ where: { gymId: data.gymId, sharedId: from }, data: { sharedId: shared.id } });
  return shared.id;
};

export const update = (id: string, data: { name: string; brand?: string | null | undefined }) => db().sharedMachine.update({ where: { id }, data: { name: data.name, ...(data.brand !== undefined && { brand: data.brand }) }, select: { id: true } });

/** The admin's photo of it, also for everybody who has the machine and no photo of their own. */
export const savePhoto = async (id: string, data: { image: string; thumb: string }) => {
  await db().sharedMachine.update({ where: { id }, data, select: { id: true } });
  await db().gymMachine.updateMany({ where: { sharedId: id, photo: { is: null } }, data: { thumb: data.thumb } });
};

/** The photo goes away from everybody who took it; their machines, names and results stay. */
export const remove = async (id: string) => {
  await db().gymMachine.updateMany({ where: { sharedId: id, photo: { is: null } }, data: { thumb: null } });
  await db().gymMachine.updateMany({ where: { sharedId: id }, data: { sharedId: null } });
  await db().sharedMachine.delete({ where: { id }, select: { id: true } });
};
