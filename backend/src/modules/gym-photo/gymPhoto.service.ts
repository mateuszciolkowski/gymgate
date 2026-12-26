import { NotFoundError, BadRequestError } from "../../common/errors.js";
import { findVisibleGym } from "../gym/gym.service.js";
import * as repo from "./gymPhoto.repository.js";
import type { GymPhotoKey } from "./gymPhoto.schema.js";

/** Keeps one account from filling the database. */
export const MAX_PHOTOS = 200;

/** The user's own photo or null; the key holds the user, so nobody can reach another person's. */
export const getPhoto = (userId: string, key: GymPhotoKey) => repo.find(userId, key);

export const savePhoto = async (userId: string, key: GymPhotoKey, image: string) => {
  if (!(await repo.canSeeExercise(userId, key.exerciseId))) throw new NotFoundError("Nie znaleziono ćwiczenia");
  if (!(await findVisibleGym(key.gymId, userId))) throw new NotFoundError("Nie znaleziono siłowni");
  if (!(await repo.find(userId, key)) && (await repo.countOf(userId)) >= MAX_PHOTOS)
    throw new BadRequestError(`Możesz mieć najwyżej ${MAX_PHOTOS} własnych zdjęć`);
  return repo.save(userId, key, image);
};

export const deletePhoto = async (userId: string, key: GymPhotoKey) => {
  await repo.remove(userId, key);
};
