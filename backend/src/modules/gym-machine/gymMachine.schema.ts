import { z } from "zod";

/** Shared by REST and sync push, so both write paths accept the same machines. */
export const gymMachineFields = {
  name: z.string().trim().min(1, "Nazwa jest wymagana").max(40),
};

const id = z.string().uuid();

export const createGymMachineBody = { id: id.optional(), gymId: id, ...gymMachineFields };
export const updateGymMachineBody = { name: gymMachineFields.name.optional() };

export const createGymMachineSchema = z.object({ body: z.object(createGymMachineBody) });
export const updateGymMachineSchema = z.object({ params: z.object({ id }), body: z.object(updateGymMachineBody) });
export const gymMachineIdSchema = z.object({ params: z.object({ id }) });

export type CreateGymMachineDto = z.infer<typeof createGymMachineSchema>["body"];
export type UpdateGymMachineDto = z.infer<typeof updateGymMachineSchema>["body"];
