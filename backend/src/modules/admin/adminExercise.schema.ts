import { z } from "zod";
import { photoStageSchema, updateExerciseSchema } from "../exercise/exercise.schema.js";
import { imageSchema } from "../gym-photo/gymPhoto.schema.js";

export const exerciseSchema = z.object({ params: z.object({ id: z.string().uuid() }) });
export const mergeSchema = exerciseSchema.extend({ body: z.object({ intoId: z.string().uuid() }) });
export const exerciseUpdateSchema = updateExerciseSchema;
export const photoKeySchema = z.object({ params: z.object({ id: z.string().uuid(), stage: photoStageSchema }) });
export const photoSchema = photoKeySchema.extend({ body: z.object({ image: imageSchema }) });
