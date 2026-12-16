import { db } from "../../config/txContext.js";
import type {
  CreateExerciseDto,
  UpdateExerciseDto,
  FilterExercisesDto,
} from "./exercise.schema.js";
import type { WriteStamp } from "../workout/workout.repository.js";
import { photosByStage } from "../../common/photoOrder.js";

// Never expose the full user row (password hash) or the email to clients (B2): no client reads it.
const creatorSelect = { id: true, firstName: true, lastName: true } as const;

export class ExerciseRepository {
  async findAll(filters?: FilterExercisesDto & { userId?: string }) {
    const orConditions = [
      { creatorUserId: null },
      { creatorUserId: "1" },
      ...(filters?.userId ? [{ creatorUserId: filters.userId }] : []),
    ];

    const andConditions: any[] = [];

    if (filters?.muscleGroup) {
      andConditions.push({ muscleGroups: { has: filters.muscleGroup } });
    }

    if (filters?.name) {
      andConditions.push({
        name: { contains: filters.name, mode: "insensitive" },
      });
    }

    const where: any =
      andConditions.length > 0
        ? { AND: [{ OR: orConditions }, ...andConditions] }
        : { OR: orConditions };

    return await db().exercise.findMany({
      where,
      include: {
        photos: photosByStage,
        creator: { select: creatorSelect },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async findById(id: string) {
    return await db().exercise.findUnique({
      where: { id },
      include: {
        photos: photosByStage,
        creator: { select: creatorSelect },
      },
    });
  }

  async create(data: CreateExerciseDto & { userId?: string; isGlobal?: boolean }, stamp?: WriteStamp) {
    const { photos, description, userId, isGlobal, name, muscleGroups, primaryMuscleGroups, muscles, primaryMuscles, equipment, compound } = data;

    // Explicit fields only: nothing else from the request may reach Prisma (nested writes).
    const createInput: any = {
      name,
      muscleGroups,
      primaryMuscleGroups: primaryMuscleGroups ?? muscleGroups.slice(0, 1),
      ...(muscles !== undefined && { muscles }),
      ...(primaryMuscles !== undefined && { primaryMuscles }),
      equipment: equipment ?? null,
      compound: compound ?? null,
      description: description ?? null,
      creatorUserId: isGlobal ? null : (userId || "1"),
      ...(stamp?.id !== undefined && { id: stamp.id }),
      ...(stamp?.createdAt !== undefined && { createdAt: stamp.createdAt }),
      ...(stamp?.updatedAt !== undefined && { updatedAt: stamp.updatedAt }),
    };

    if (photos && photos.length > 0) {
      createInput.photos = {
        create: photos,
      };
    }

    return await db().exercise.create({
      data: createInput,
      include: {
        photos: photosByStage,
        creator: { select: creatorSelect },
      },
    });
  }

  async update(id: string, data: UpdateExerciseDto, stamp?: WriteStamp) {
    const updateData: any = {};

    if (data.name !== undefined) {
      updateData.name = data.name;
    }

    if (data.muscleGroups !== undefined) {
      updateData.muscleGroups = data.muscleGroups;
    }

    if (data.primaryMuscleGroups !== undefined) {
      updateData.primaryMuscleGroups = data.primaryMuscleGroups;
    }

    for (const key of ["muscles", "primaryMuscles", "equipment", "compound"] as const) {
      if (data[key] !== undefined) updateData[key] = data[key];
    }

    if (data.description !== undefined) {
      updateData.description = data.description ?? null;
    }

    if (stamp?.updatedAt !== undefined) {
      updateData.updatedAt = stamp.updatedAt;
    }

    return await db().exercise.update({
      where: { id },
      data: updateData,
      include: {
        photos: photosByStage,
        creator: { select: creatorSelect },
      },
    });
  }

  /** Whether another user's workout or plan uses the exercise (deleting it would cascade into their data). */
  async isUsedByOthers(id: string, userId: string) {
    const [items, planItems] = await Promise.all([
      db().workoutItem.count({ where: { exerciseId: id, workout: { userId: { not: userId } } } }),
      db().workoutPlanItem.count({ where: { exerciseId: id, plan: { OR: [{ creatorUserId: null }, { creatorUserId: { not: userId } }] } } }),
    ]);
    return items + planItems > 0;
  }

  async delete(id: string) {
    return await db().exercise.delete({
      where: { id },
    });
  }
}
