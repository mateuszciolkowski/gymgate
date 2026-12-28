import type { PhotoStage } from "@prisma/client";
import { photosByStage } from "../../common/photoOrder.js";
import { db } from "../../config/txContext.js";

/** Prisma queries of the exercises in the admin panel (ADR 122). */

const FOLDER = "exercise-photos/";
const include = {
  photos: photosByStage,
  creator: { select: { id: true, firstName: true, lastName: true } },
  _count: { select: { workoutItems: true, planItems: true } },
} as const;

export const findAll = () => db().exercise.findMany({ include, orderBy: [{ createdAt: "desc" }, { id: "asc" }] });
export const find = (id: string) => db().exercise.findUnique({ where: { id }, include });

/** Same row, no owner: workouts, plans, statistics and notes keep pointing at it. */
export const removeOwner = (id: string) => db().exercise.update({ where: { id }, data: { creatorUserId: null }, select: { id: true } });

/** Files committed to backend/uploads have no row here, so they stay. */
export const removePhotos = async (exerciseId: string, photoStage: PhotoStage) => {
  const photos = await db().exercisePhoto.findMany({ where: { exerciseId, photoStage }, select: { photoUrl: true } });
  await db().exercisePhoto.deleteMany({ where: { exerciseId, photoStage } });
  await db().exercisePhotoFile.deleteMany({ where: { exerciseId, name: { in: photos.map((p) => p.photoUrl.replace(FOLDER, "")) } } });
};

export const addPhoto = async (exerciseId: string, photoStage: PhotoStage, name: string, image: string) => {
  await db().exercisePhotoFile.create({ data: { name, exerciseId, image }, select: { name: true } });
  await db().exercisePhoto.create({ data: { exerciseId, photoStage, photoUrl: FOLDER + name }, select: { id: true } });
};

export const findPhotoFile = (name: string) => db().exercisePhotoFile.findUnique({ where: { name }, select: { image: true } });
