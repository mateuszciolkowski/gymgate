import { z } from "zod";
import { gymMachineFields } from "../gym-machine/gymMachine.schema.js";

export const machineSchema = z.object({ params: z.object({ id: z.string().uuid() }) });
export const machineNameSchema = machineSchema.extend({ body: z.object(gymMachineFields) });
