import { z } from "zod";
import { gymMachineFields, saveMachinePhotoSchema } from "../gym-machine/gymMachine.schema.js";

export const machineSchema = z.object({ params: z.object({ id: z.string().uuid() }) });
/** `brand`: who made it; an empty one clears it, one that is not sent stays. */
export const machineNameSchema = machineSchema.extend({
  body: z.object({ ...gymMachineFields, brand: z.string().trim().max(40).nullable().optional().transform((b) => (b === "" ? null : b)) }),
});
export const machinePhotoSchema = saveMachinePhotoSchema;
export type MachineNameDto = z.infer<typeof machineNameSchema>["body"];
export type MachinePhotoDto = z.infer<typeof machinePhotoSchema>["body"];
