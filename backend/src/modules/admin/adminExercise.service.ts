import { randomUUID } from "node:crypto";
import type { PhotoStage } from "@prisma/client";
import { ConflictError, NotFoundError } from "../../common/errors.js";
import { isGlobalCreatorId } from "../../config/constants.js";
import { runInUserTx } from "../../config/txContext.js";
import type { UpdateExerciseDto } from "../exercise/exercise.schema.js";
import { ExerciseService } from "../exercise/exercise.service.js";
import * as repo from "./adminExercise.repository.js";
import { addLog } from "./admin.repository.js";

/** Every exercise in the admin panel (ADR 122): edit, photos, make a person's exercise a shared one. */

const exerciseService = new ExerciseService();

type Row = NonNullable<Awaited<ReturnType<typeof repo.find>>>;

/** `author`: null = a shared exercise. */
export const toEntry = ({ _count, creator, creatorUserId, ...exercise }: Row) => {
  const shared = isGlobalCreatorId(creatorUserId);
  return {
    ...exercise,
    creatorUserId: shared ? null : creatorUserId,
    author: shared || !creator ? null : { userId: creator.id, name: `${creator.firstName} ${creator.lastName}`.trim() },
    workoutCount: _count.workoutItems,
    planCount: _count.planItems,
  };
};

export const find = async (id: string) => {
  const exercise = await repo.find(id);
  if (!exercise) throw new NotFoundError("Nie znaleziono ćwiczenia");
  return exercise;
};

export const listExercises = async () => ({ exercises: (await repo.findAll()).map(toEntry) });

/** The change and, for a person's exercise, its entry in the log: both or none. Answers the exercise after the change. */
const change = async (adminId: string, id: string, action: string, work: (exercise: Row) => Promise<unknown>) => {
  const owner = (await find(id)).creatorUserId;
  // The owner's lock: their own edit or sync does not run in the middle.
  return runInUserTx(isGlobalCreatorId(owner) ? adminId : owner!, async () => {
    const exercise = await find(id);
    await work(exercise);
    if (!isGlobalCreatorId(exercise.creatorUserId)) await addLog(adminId, exercise.creatorUserId!, `EXERCISE_${action}`, { exerciseName: exercise.name });
    return toEntry(await find(id));
  });
};

export const updateExercise = (adminId: string, id: string, data: UpdateExerciseDto) =>
  change(adminId, id, "UPDATED", () => exerciseService.updateExercise(id, data, adminId, true));

export const shareExercise = (adminId: string, id: string) =>
  change(adminId, id, "SHARED", async (exercise) => {
    if (isGlobalCreatorId(exercise.creatorUserId)) throw new ConflictError("To ćwiczenie jest już globalne");
    await repo.removeOwner(id);
  });

/** Always a new name: both clients and the browser keep a photo by its address. */
export const savePhoto = (adminId: string, id: string, stage: PhotoStage, image: string) =>
  change(adminId, id, "PHOTO", async () => {
    await repo.removePhotos(id, stage);
    await repo.addPhoto(id, stage, `${id}-${stage.toLowerCase()}-${randomUUID()}.jpeg`, image);
  });

export const deletePhoto = (adminId: string, id: string, stage: PhotoStage) => change(adminId, id, "PHOTO", () => repo.removePhotos(id, stage));

export const readPhotoFile = async (name: string): Promise<Buffer | null> => {
  const file = await repo.findPhotoFile(name);
  return file && Buffer.from(file.image, "base64");
};
