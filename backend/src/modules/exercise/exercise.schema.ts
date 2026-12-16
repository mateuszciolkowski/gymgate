import { z } from 'zod';
import { Equipment, MuscleGroup, PhotoStage } from '@prisma/client';

export const muscleGroupSchema = z.nativeEnum(MuscleGroup);
export const equipmentSchema = z.nativeEnum(Equipment);
export const photoStageSchema = z.nativeEnum(PhotoStage);

export const exercisePhotoSchema = z.object({
  photoStage: photoStageSchema,
  photoUrl: z.string().url().or(z.string().min(1)),
});

export const createExerciseSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Nazwa jest wymagana').max(200),
    muscleGroups: z.array(muscleGroupSchema).min(1, 'Wybierz co najmniej jedną partię mięśni'),
    // Subset of muscleGroups (ADR 017); missing = the first group.
    primaryMuscleGroups: z.array(muscleGroupSchema).optional(),
    // Detailed muscles (ADR 029); when sent, the server derives muscleGroups / primaryMuscleGroups from them.
    muscles: z.array(muscleGroupSchema).min(1).optional(),
    primaryMuscles: z.array(muscleGroupSchema).optional(),
    equipment: equipmentSchema.nullable().optional(),
    // Multi-joint or single-joint (ADR 030); null = derived from muscles.
    compound: z.boolean().nullable().optional(),
    description: z.string().optional(),
    photos: z.array(exercisePhotoSchema).optional(),
    isGlobal: z.boolean().optional(),
  }),
});

export const updateExerciseSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
  }),
  body: z.object({
    name: z.string().min(1).max(200).optional(),
    muscleGroups: z.array(muscleGroupSchema).min(1).optional(),
    primaryMuscleGroups: z.array(muscleGroupSchema).optional(),
    muscles: z.array(muscleGroupSchema).min(1).optional(),
    primaryMuscles: z.array(muscleGroupSchema).optional(),
    equipment: equipmentSchema.nullable().optional(),
    // Multi-joint or single-joint (ADR 030); null = derived from muscles.
    compound: z.boolean().nullable().optional(),
    description: z.string().optional(),
  }),
});

export const getExerciseSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
  }),
});

export const filterExercisesSchema = z.object({
  query: z.object({
    muscleGroup: muscleGroupSchema.optional(),
    name: z.string().optional(),
    creatorUserId: z.string().optional(),
  }),
});

export type CreateExerciseDto = z.infer<typeof createExerciseSchema>['body'];
export type UpdateExerciseDto = z.infer<typeof updateExerciseSchema>['body'];
export type FilterExercisesDto = z.infer<typeof filterExercisesSchema>['query'];
