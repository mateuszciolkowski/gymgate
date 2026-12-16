import { NotFoundError, ForbiddenError, ConflictError } from "../../common/errors.js";
import { isGlobalCreatorId } from "../../config/constants.js";
import { ExerciseRepository } from "./exercise.repository.js";
import { exerciseMuscles, exercisePrimaryMuscles, fromLegacy, toLegacy } from "./muscles.js";
import type { MuscleGroup } from "@prisma/client";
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

type MuscleFields = {
  muscleGroups: MuscleGroup[];
  primaryMuscleGroups: MuscleGroup[];
  muscles: MuscleGroup[];
  primaryMuscles: MuscleGroup[];
};
type MuscleInput = { [K in keyof MuscleFields]?: MuscleFields[K] | undefined };

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x)) && b.every((x) => a.includes(x));

/**
 * The four muscle fields of a write (ADR 029). Detailed fields sent: legacy ones derived from them. Legacy only (old
 * build): detailed ones from fromLegacy, unless the legacy list is the one already stored (a form resending it).
 * Undefined when the write touches no muscle field.
 */
export function resolveMuscleFields(input: MuscleInput, current?: MuscleFields): MuscleFields | undefined {
  if (input.muscles !== undefined || input.primaryMuscles !== undefined) {
    const muscles = input.muscles ?? current?.muscles ?? [];
    const primaryMuscles = resolvePrimaryMuscleGroups(muscles, input.primaryMuscles, current?.primaryMuscles);
    return {
      muscles,
      primaryMuscles,
      muscleGroups: toLegacy(muscles) as MuscleGroup[],
      primaryMuscleGroups: toLegacy(primaryMuscles) as MuscleGroup[],
    };
  }
  if (input.muscleGroups === undefined && input.primaryMuscleGroups === undefined) return undefined;
  const muscleGroups = input.muscleGroups ?? current?.muscleGroups ?? [];
  const primaryMuscleGroups = resolvePrimaryMuscleGroups(muscleGroups, input.primaryMuscleGroups, current?.primaryMuscleGroups);
  const keepMuscles = current !== undefined && sameSet(muscleGroups, current.muscleGroups);
  // Stored detailed fields stay as they are, a legacy-only value in them included (ADR 034: user rows are not rewritten).
  const stored = keepMuscles && current.muscles.length > 0;
  const muscles = (stored ? current.muscles : keepMuscles ? exerciseMuscles(current) : fromLegacy(muscleGroups)) as MuscleGroup[];
  const keepPrimary = keepMuscles && sameSet(primaryMuscleGroups, current.primaryMuscleGroups);
  const primaryMuscles = (
    keepPrimary
      ? stored ? current.primaryMuscles : exercisePrimaryMuscles(current)
      : resolvePrimaryMuscleGroups(muscles, fromLegacy(primaryMuscleGroups) as MuscleGroup[])
  ) as MuscleGroup[];
  return { muscleGroups, primaryMuscleGroups, muscles, primaryMuscles };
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
    const input = { ...data, ...resolveMuscleFields(data) };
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

    const input = { ...data, ...resolveMuscleFields(data, exercise) };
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
