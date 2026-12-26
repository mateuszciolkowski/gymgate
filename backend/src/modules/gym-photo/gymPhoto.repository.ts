import { db } from "../../config/txContext.js";
import type { GymPhotoKey } from "./gymPhoto.schema.js";

const select = { image: true, updatedAt: true } as const;
const where = (userId: string, key: GymPhotoKey) => ({ userId_exerciseId_gymId: { userId, exerciseId: key.exerciseId, gymId: key.gymId } });

export const find = (userId: string, key: GymPhotoKey) => db().exerciseGymPhoto.findUnique({ where: where(userId, key), select });

export const countOf = (userId: string) => db().exerciseGymPhoto.count({ where: { userId } });

export const save = (userId: string, key: GymPhotoKey, image: string) =>
  db().exerciseGymPhoto.upsert({
    where: where(userId, key),
    create: { userId, exerciseId: key.exerciseId, gymId: key.gymId, image },
    update: { image },
    select,
  });

export const remove = (userId: string, key: GymPhotoKey) =>
  db().exerciseGymPhoto.deleteMany({ where: { userId, exerciseId: key.exerciseId, gymId: key.gymId } });

/** Built-in, the user's own, or one they trained (another person's exercise from a shared plan). */
export const canSeeExercise = async (userId: string, exerciseId: string) =>
  (await db().exercise.count({
    where: {
      id: exerciseId,
      OR: [{ creatorUserId: null }, { creatorUserId: { in: ["1", userId] } }, { workoutItems: { some: { workout: { userId } } } }],
    },
  })) > 0;
