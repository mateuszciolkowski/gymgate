import { z } from "zod";
import { imageSchema } from "../gym-photo/gymPhoto.schema.js";

/** Shared by REST and sync push, so both write paths accept the same machines. */
export const gymMachineFields = {
  name: z.string().trim().min(1, "Nazwa jest wymagana").max(40),
};

/** What the machine is used for (ADR 165); optional, older clients do not send it. */
export const gymMachineUse = {
  station: z.string().trim().min(1).max(60).nullable().optional(),
  exerciseIds: z.array(z.string().uuid()).max(100).optional(),
  /** Who made it (ADR 169); an empty one clears it. */
  brand: z.string().trim().max(40).nullable().optional().transform((b) => (b === "" ? null : b)),
  /** The ready machine the user picked (ADR 167); one that is gone meanwhile is ignored. */
  sharedId: z.string().uuid().optional(),
};
/** Set once, at the create: whether the row names the machine of items without `gymMachineId`. */
export const gymMachineOrdinary = { ordinary: z.boolean().optional() };

/** Characters of base64 of the list picture, about 18 kB. */
export const MAX_THUMB_CHARS = 24_000;

const id = z.string().uuid();

export const createGymMachineBody = { id: id.optional(), gymId: id, ...gymMachineFields, ...gymMachineUse, ...gymMachineOrdinary };
export const updateGymMachineBody = { name: gymMachineFields.name.optional(), ...gymMachineUse };

export const createGymMachineSchema = z.object({ body: z.object(createGymMachineBody) });
export const updateGymMachineSchema = z.object({ params: z.object({ id }), body: z.object(updateGymMachineBody) });
export const gymMachineIdSchema = z.object({ params: z.object({ id }) });
export const listGymMachinesSchema = z.object({ query: z.object({ ordinary: z.literal("1").optional() }) });
export const sharedMachinesSchema = z.object({ query: z.object({ gymId: id, brand: z.string().trim().min(1).max(40).optional(), station: z.string().trim().min(1).max(60).optional() }) });
export type SharedMachinesQuery = z.infer<typeof sharedMachinesSchema>["query"];
export const saveMachinePhotoSchema = z.object({
  params: z.object({ id }),
  body: z.object({ image: imageSchema, thumb: imageSchema.max(MAX_THUMB_CHARS, "Miniatura jest za duża") }),
});

export type CreateGymMachineDto = z.infer<typeof createGymMachineSchema>["body"];
export type UpdateGymMachineDto = z.infer<typeof updateGymMachineSchema>["body"];
export type SaveMachinePhotoDto = z.infer<typeof saveMachinePhotoSchema>["body"];
