import { BadRequestError, ForbiddenError, NotFoundError } from "../../common/errors.js";
import { findVisibleGym } from "../gym/gym.service.js";
import type { WriteStamp } from "../workout/workout.repository.js";
import * as repo from "./gymMachine.repository.js";
import type { CreateGymMachineDto, SaveMachinePhotoDto, SharedMachinesQuery, UpdateGymMachineDto } from "./gymMachine.schema.js";

const NOT_FOUND = "Nie znaleziono maszyny";

/** `withOrdinary`: older clients would take the named ordinary machine for one more machine, so it is sent only when asked for. */
export const listMachines = (userId: string, withOrdinary = false) => repo.findByUser(userId, withOrdinary);

/** Keeps one account from filling the database. */
export const MAX_PHOTOS = 200;

/** Most ready machines in one answer; those used by most people come first. */
const MAX_SHARED = 100;
const MAX_BRAND = 20;

/** Ready machines for a gym (ADR 167), its own and those of gyms with a similar name; with a `brand` those of that maker anywhere (ADR 169). */
export const listShared = async ({ gymId, brand, station }: SharedMachinesQuery, userId: string) => {
  const gym = await findVisibleGym(gymId, userId);
  if (!gym) throw new NotFoundError("Nie znaleziono siłowni");
  const answer = (rows: Awaited<ReturnType<typeof repo.findShared>>) => rows.map(({ _count, ...m }) => ({ ...m, users: _count.machines }));
  // Escaped for the same reason as below.
  if (brand) return answer(await repo.findByBrand(brand.replace(/[\\%_]/g, "\\$&"), station, MAX_BRAND));
  // "Just GYM, Piotrkowska 157A" -> "Just". Escaped: Prisma leaves % and _ as wildcards.
  const first = (/[\p{L}\d]{3,}/u.exec(gym.name)?.[0] ?? gym.name).replace(/[\\%_]/g, "\\$&");
  return answer(await repo.findShared(gymId, first, MAX_SHARED));
};

/** The picked ready machine and its small photo, which never replaces the user's own. */
const sharedOf = async (sharedId: string | undefined, ownPhoto: boolean) => {
  const shared = sharedId && (await repo.findSharedThumb(sharedId));
  return shared ? { sharedId: shared.id, ...(!ownPhoto && { thumb: shared.thumb }) } : {};
};

/** The machine when it is the user's; another user's is reported as missing. */
const getOwn = async (id: string, userId: string) => {
  const machine = await repo.findById(id);
  if (!machine || machine.userId !== userId) throw new NotFoundError(NOT_FOUND);
  return machine;
};

const useOf = (data: Pick<UpdateGymMachineDto, "station" | "exerciseIds" | "brand">) => ({
  ...(data.station !== undefined && { station: data.station }),
  ...(data.brand !== undefined && { brand: data.brand }),
  ...(data.exerciseIds !== undefined && { exerciseIds: [...new Set(data.exerciseIds)] }),
});

export const createMachine = async (data: CreateGymMachineDto, userId: string, stamp?: Pick<WriteStamp, "createdAt" | "updatedAt">) => {
  if (data.id) {
    const existing = await repo.findById(data.id);
    if (existing) {
      if (existing.userId !== userId) throw new ForbiddenError("Możesz zmieniać tylko własne maszyny");
      return existing; // a retry of the same create
    }
  }
  if (!(await findVisibleGym(data.gymId, userId))) throw new NotFoundError("Nie znaleziono siłowni");
  return repo.create({
    ...(data.id && { id: data.id }),
    userId,
    gymId: data.gymId,
    name: data.name,
    ...(data.ordinary && { ordinary: true }),
    ...useOf(data),
    ...(await sharedOf(data.sharedId, false)),
    ...stamp,
  });
};

export const updateMachine = async (id: string, data: UpdateGymMachineDto, userId: string, stamp?: Pick<WriteStamp, "updatedAt">) => {
  await getOwn(id, userId);
  return repo.update(id, { ...(data.name !== undefined && { name: data.name }), ...useOf(data), ...(data.sharedId && (await sharedOf(data.sharedId, !!(await repo.findPhoto(id))))), ...stamp });
};

export const deleteMachine = async (id: string, userId: string) => {
  await getOwn(id, userId);
  await repo.remove(id);
};

/** The photo of an own machine, else of the ready one it was picked from; null without one. */
export const getPhoto = async (id: string, userId: string) => {
  const { sharedId } = await getOwn(id, userId);
  const photo = (await repo.findPhoto(id)) ?? (sharedId ? await repo.findSharedPhoto(sharedId) : null);
  return photo?.image ? photo : null;
};

export const savePhoto = async (id: string, data: SaveMachinePhotoDto, userId: string) => {
  await getOwn(id, userId);
  if (!(await repo.findPhoto(id)) && (await repo.countPhotos(userId)) >= MAX_PHOTOS)
    throw new BadRequestError(`Możesz mieć najwyżej ${MAX_PHOTOS} zdjęć maszyn`);
  return repo.savePhoto(id, data.image, data.thumb);
};

export const deletePhoto = async (id: string, userId: string) => {
  await getOwn(id, userId);
  return repo.removePhoto(id);
};

/**
 * The machine id to store on a workout item. The id when it is the user's, `null` when sent but not theirs
 * or missing (the item is saved without it, never refused), `undefined` when not sent. The ordinary machine is `null` too:
 * its items carry no id (ADR 165).
 */
export const ownMachineId = async (userId: string, id: string | null | undefined): Promise<string | null | undefined> => {
  if (id === undefined) return undefined;
  if (id === null) return null;
  const machine = await repo.findById(id);
  return machine?.userId === userId && !machine.ordinary ? id : null;
};
