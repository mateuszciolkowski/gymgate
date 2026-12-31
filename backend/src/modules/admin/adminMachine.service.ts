import { ConflictError, NotFoundError } from "../../common/errors.js";
import { runInUserTx } from "../../config/txContext.js";
import { addLog } from "./admin.repository.js";
import * as repo from "./adminMachine.repository.js";
import type { MachineNameDto, MachinePhotoDto } from "./adminMachine.schema.js";

/** Ready machines (ADR 167): an admin makes a copy of a person's machine available to everybody. */

const NOT_FOUND = "Nie znaleziono maszyny";
const MAX_OFFERED = 200;
/** `stationOf` of an exercise with a machine of its own: "ex:<exercise id>". */
const OWN_EXERCISE = /^ex:(.+)$/;

type SharedRow = Awaited<ReturnType<typeof repo.findAllShared>>[number];
const toShared = ({ _count, exerciseIds: _, gymId: __, ...m }: SharedRow) => ({ ...m, users: _count.machines });

/** People's machines come without the person: only the machine matters here. */
export const listMachines = async () => ({
  shared: (await repo.findAllShared()).map(toShared),
  offered: (await repo.findOffered(MAX_OFFERED)).map(({ _count, ...m }) => ({ ...m, itemCount: _count.items })),
});

const findOffered = async (id: string) => {
  const machine = await repo.findMachine(id);
  // A private gym is nobody else's business, so its machines are not shown either.
  if (!machine || machine.gym.creatorUserId) throw new NotFoundError(NOT_FOUND);
  return machine;
};

const findShared = async (id: string) => {
  const shared = await repo.findShared(id);
  if (!shared) throw new NotFoundError(NOT_FOUND);
  return shared;
};

export const machinePhoto = async (id: string) => {
  const m = await findOffered(id);
  return { image: m.photo?.image ?? m.shared?.image ?? null };
};
export const sharedPhoto = async (id: string) => ({ image: (await findShared(id)).image });

export const shareMachine = async (adminId: string, id: string, { name, brand }: MachineNameDto) => {
  const { userId } = await findOffered(id);
  // The owner's lock: their own edit or sync does not run in the middle.
  return runInUserTx(userId, async () => {
    const m = await findOffered(id);
    if (m.shared && m.shared.gymId === m.gymId) throw new ConflictError("Ta maszyna jest już na wspólnej liście");
    if (!m.station && !m.exerciseIds.length) throw new ConflictError("Nie wiadomo, do jakich ćwiczeń jest ta maszyna");
    const own = OWN_EXERCISE.exec(m.station ?? "")?.[1];
    const everybodys = await repo.findSharedExercises([...m.exerciseIds, ...(own ? [own] : [])]);
    const exerciseIds = m.exerciseIds.filter((e) => everybodys.includes(e));
    if (m.exerciseIds.length ? !exerciseIds.length : own && !everybodys.includes(own))
      throw new ConflictError("Ta maszyna jest do prywatnego ćwiczenia tej osoby. Najpierw zrób to ćwiczenie globalnym.");
    // A station of a private exercise would show its id; the picked exercises say enough.
    const station = own && !everybodys.includes(own) ? null : m.station;
    const image = m.photo?.image ?? m.shared?.image ?? null;
    const shared = await repo.share(id, m.sharedId, { gymId: m.gymId, name, brand: brand === undefined ? m.brand : brand, station, exerciseIds, thumb: image ? m.thumb : null, image });
    await addLog(adminId, userId, "MACHINE_SHARED", { machineName: name });
    return sharedRow(shared);
  });
};

export const updateShared = async (id: string, data: MachineNameDto) => {
  await findShared(id);
  await repo.update(id, data);
  return sharedRow(id);
};

export const saveSharedPhoto = async (id: string, photo: MachinePhotoDto) => {
  await findShared(id);
  await repo.savePhoto(id, photo);
  return sharedRow(id);
};

const sharedRow = async (id: string) => {
  const { image: _, ...row } = await findShared(id);
  return toShared(row);
};

export const removeShared = async (id: string) => {
  await findShared(id);
  await repo.remove(id);
};
