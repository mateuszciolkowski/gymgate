import { NotFoundError, ForbiddenError } from "../../common/errors.js";
import { isGlobalCreatorId } from "../../config/constants.js";
import { ExerciseRepository } from "./exercise.repository.js";
import type {
  CreateExerciseDto,
  UpdateExerciseDto,
  FilterExercisesDto,
} from "./exercise.schema.js";
import type { WriteStamp } from "../workout/workout.repository.js";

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
      throw new NotFoundError("Exercise not found");
    }

    return exercise;
  }

  async createExercise(
    data: CreateExerciseDto & { userId?: string; isGlobal?: boolean },
    stamp?: WriteStamp,
  ) {
    return stamp ? this.repository.create(data, stamp) : this.repository.create(data);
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
      throw new ForbiddenError("Unauthorized: You can only edit your own exercises");
    }

    return stamp ? this.repository.update(id, data, stamp) : this.repository.update(id, data);
  }

  async deleteExercise(id: string, userId: string, isAdmin = false) {
    const exercise = await this.getExerciseById(id);

    if (!isAdmin && exercise.creatorUserId !== userId) {
      throw new ForbiddenError("Unauthorized: You can only delete your own exercises");
    }

    return this.repository.delete(id);
  }
}
