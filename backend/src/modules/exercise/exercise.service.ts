import { NotFoundError, ForbiddenError, ConflictError } from "../../common/errors.js";
import { isGlobalCreatorId } from "../../config/constants.js";
import { ExerciseRepository } from "./exercise.repository.js";
import type {
  CreateExerciseDto,
  UpdateExerciseDto,
  FilterExercisesDto,
} from "./exercise.schema.js";
import type { WriteStamp } from "../workout/workout.repository.js";

/**
 * Primary groups kept a non-empty subset of `groups` (ADR 017): the requested ones (else the current ones) that are
 * still in the list, or the first group when none is. Old clients that never send them keep working.
 */
export function resolvePrimaryMuscleGroups<G extends string>(groups: G[], requested?: G[], current?: G[]): G[] {
  const kept = [...new Set(requested ?? current ?? [])].filter((g) => groups.includes(g));
  return kept.length > 0 ? kept : groups.slice(0, 1);
}

export class ExerciseService {
  private repository: ExerciseRepository;

  constructor() {
    this.repository = new ExerciseRepository();
  }

  async getAllExercises(filters?: FilterExercisesDto & { userId?: string }) {
    return this.repository.findAll(filters);
  }

  /** With `viewerId`: another user's private exercise is reported as missing. */
  async getExerciseById(id: string, viewerId?: string) {
    const exercise = await this.repository.findById(id);

    if (
      !exercise ||
      (viewerId !== undefined && !isGlobalCreatorId(exercise.creatorUserId) && exercise.creatorUserId !== viewerId)
    ) {
      throw new NotFoundError("Nie znaleziono ćwiczenia");
    }

    return exercise;
  }

  async createExercise(
    data: CreateExerciseDto & { userId?: string; isGlobal?: boolean },
    stamp?: WriteStamp,
  ) {
    const input = { ...data, primaryMuscleGroups: resolvePrimaryMuscleGroups(data.muscleGroups, data.primaryMuscleGroups) };
    return stamp ? this.repository.create(input, stamp) : this.repository.create(input);
  }

  async updateExercise(
    id: string,
    data: UpdateExerciseDto,
    userId: string,
    isAdmin = false,
    stamp?: Pick<WriteStamp, "updatedAt">,
  ) {
    const exercise = await this.getExerciseById(id);

    if (!isAdmin && exercise.creatorUserId !== userId) {
      throw new ForbiddenError("Możesz edytować tylko własne ćwiczenia");
    }

    const input =
      data.muscleGroups !== undefined || data.primaryMuscleGroups !== undefined
        ? {
            ...data,
            primaryMuscleGroups: resolvePrimaryMuscleGroups(
              data.muscleGroups ?? exercise.muscleGroups,
              data.primaryMuscleGroups,
              exercise.primaryMuscleGroups,
            ),
          }
        : data;
    return stamp ? this.repository.update(id, input, stamp) : this.repository.update(id, input);
  }

  async deleteExercise(id: string, userId: string, isAdmin = false) {
    const exercise = await this.getExerciseById(id);

    if (!isAdmin && exercise.creatorUserId !== userId) {
      throw new ForbiddenError("Możesz usuwać tylko własne ćwiczenia");
    }
    // Workout items and plan items cascade with the exercise: never erase another user's history (admin included).
    if (await this.repository.isUsedByOthers(id, userId)) {
      throw new ConflictError("Tego ćwiczenia używają treningi lub plany innych osób, więc nie można go usunąć");
    }

    return this.repository.delete(id);
  }
}
