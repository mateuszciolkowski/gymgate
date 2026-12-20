import { ForbiddenError, NotFoundError } from "../../common/errors.js";
import { findVisibleGym } from "../gym/gym.service.js";
import type { WriteStamp } from "../workout/workout.repository.js";
import * as repo from "./gymMachine.repository.js";
import type { CreateGymMachineDto, UpdateGymMachineDto } from "./gymMachine.schema.js";

const NOT_FOUND = "Nie znaleziono maszyny";

export const listMachines = (userId: string) => repo.findByUser(userId);

/** The machine when it is the user's; another user's is reported as missing. */
const getOwn = async (id: string, userId: string) => {
  const machine = await repo.findById(id);
  if (!machine || machine.userId !== userId) throw new NotFoundError(NOT_FOUND);
  return machine;
};

export const createMachine = async (data: CreateGymMachineDto, userId: string, stamp?: Pick<WriteStamp, "createdAt" | "updatedAt">) => {
  if (data.id) {
    const existing = await repo.findById(data.id);
    if (existing) {
      if (existing.userId !== userId) throw new ForbiddenError("Możesz zmieniać tylko własne maszyny");
      return existing; // a retry of the same create
    }
  }
  if (!(await findVisibleGym(data.gymId, userId))) throw new NotFoundError("Nie znaleziono siłowni");
  return repo.create({ ...(data.id && { id: data.id }), userId, gymId: data.gymId, name: data.name, ...stamp });
};

export const updateMachine = async (id: string, data: UpdateGymMachineDto, userId: string, stamp?: Pick<WriteStamp, "updatedAt">) => {
  await getOwn(id, userId);
  return repo.update(id, { ...(data.name !== undefined && { name: data.name }), ...stamp });
};

export const deleteMachine = async (id: string, userId: string) => {
  await getOwn(id, userId);
  await repo.remove(id);
};

/**
 * The machine id to store on a workout item. The id when it is the user's, `null` when sent but not theirs
 * or missing (the item is saved without it, never refused), `undefined` when not sent.
 */
export const ownMachineId = async (userId: string, id: string | null | undefined): Promise<string | null | undefined> => {
  if (id === undefined) return undefined;
  if (id === null) return null;
  const machine = await repo.findById(id);
  return machine?.userId === userId ? id : null;
};
