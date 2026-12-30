import { ConflictError, ForbiddenError, NotFoundError } from "../../common/errors.js";
import type { WriteStamp } from "../workout/workout.repository.js";
import * as repo from "./gym.repository.js";
import type { CreateGymDto, UpdateGymDto } from "./gym.schema.js";

export interface Actor {
  userId: string;
  isAdmin: boolean;
}

const NOT_FOUND = "Nie znaleziono siłowni";

export const listGyms = (userId: string) => repo.findVisible(userId);

/** The gym when the user may see it (global or own), else null. */
export const findVisibleGym = async (id: string, userId: string) => (await repo.findVisible(userId, [id]))[0] ?? null;

/** The gym when the actor may change it. Another user's private gym is reported as missing. */
const getEditable = async (id: string, actor: Actor) => {
  const gym = await findVisibleGym(id, actor.userId);
  if (!gym) throw new NotFoundError(NOT_FOUND);
  if (gym.creatorUserId === null && !actor.isAdmin) throw new ForbiddenError("Możesz zmieniać tylko własne siłownie");
  return gym;
};

export const createGym = async (data: CreateGymDto, actor: Actor, stamp?: Pick<WriteStamp, "createdAt" | "updatedAt">) => {
  if (data.isGlobal && !actor.isAdmin) throw new ForbiddenError("Brak uprawnień do dodawania siłowni widocznych dla wszystkich");
  if (data.id) {
    const existing = await repo.findById(data.id);
    if (existing) {
      const own = existing.creatorUserId === actor.userId || (actor.isAdmin && existing.creatorUserId === null);
      if (!own) throw new ForbiddenError("Możesz zmieniać tylko własne siłownie");
      return existing; // a retry of the same create
    }
  }
  return repo.create({
    ...(data.id && { id: data.id }),
    name: data.name,
    street: data.street || null,
    city: data.city || null,
    latitude: data.latitude ?? null,
    longitude: data.longitude ?? null,
    website: data.website || null,
    creatorUserId: data.isGlobal ? null : actor.userId,
    ...stamp,
  });
};

export const updateGym = async (id: string, data: UpdateGymDto, actor: Actor, stamp?: Pick<WriteStamp, "updatedAt">) => {
  await getEditable(id, actor);
  return repo.update(id, {
    ...(data.name !== undefined && { name: data.name }),
    ...(data.street !== undefined && { street: data.street || null }),
    ...(data.city !== undefined && { city: data.city || null }),
    ...(data.latitude !== undefined && { latitude: data.latitude }),
    ...(data.longitude !== undefined && { longitude: data.longitude }),
    ...(data.website !== undefined && { website: data.website || null }),
    ...stamp,
  });
};

export const deleteGym = async (id: string, actor: Actor) => {
  await getEditable(id, actor);
  if (await repo.isUsedByOthers(id, actor.userId)) throw new ConflictError("Z tej siłowni korzystają inne osoby, więc nie można jej usunąć");
  await repo.remove(id);
};

export interface GymLink {
  gymId?: string | null;
  gymName?: string | null;
}

/**
 * The `gymId` / `gymName` pair to store on a workout (ADR 018). Undefined fields stay untouched.
 * - A visible gym: the link and its name.
 * - A gym the user cannot see (deleted while offline, someone else's): no link, the sent name. The workout is never refused.
 * - Only a name (older clients): the link is dropped when the name really changes. Edit forms resend the old one.
 */
export const resolveGymLink = async (
  userId: string,
  input: { gymId?: string | null | undefined; gymName?: string | null | undefined },
  current: GymLink = {},
): Promise<GymLink> => {
  if (input.gymId) {
    const gym = await findVisibleGym(input.gymId, userId);
    if (gym) return { gymId: gym.id, gymName: gym.name };
  }
  // An unseen gym sent without a name keeps the stored name (ADR 018); an explicit null clears both.
  if (input.gymId) return input.gymName === undefined ? { gymId: null } : { gymId: null, gymName: input.gymName };
  if (input.gymId === null) return { gymId: null, gymName: input.gymName ?? null };
  if (input.gymName === undefined) return {};
  const changed = (input.gymName || null) !== (current.gymName || null);
  return { gymName: input.gymName, ...(changed && current.gymId && { gymId: null }) };
};

/** Prisma relation input for a resolved link. */
export const gymRelation = (link: GymLink, hadGym: boolean) =>
  link.gymId ? { gym: { connect: { id: link.gymId } } } : link.gymId === null && hadGym ? { gym: { disconnect: true } } : {};

/** Relation input for the account's default gym; a gym the user cannot see is refused. */
export const defaultGymRelation = async (userId: string, gymId: string | null) => {
  if (gymId === null) return { defaultGym: { disconnect: true } };
  if (!(await findVisibleGym(gymId, userId))) throw new NotFoundError(NOT_FOUND);
  return { defaultGym: { connect: { id: gymId } } };
};
