import { z } from "zod";

/** Shared by REST and sync push, so both write paths accept the same gyms. */
export const gymFields = {
  name: z.string().trim().min(1, "Nazwa jest wymagana").max(200),
  street: z.string().trim().max(200).nullish(),
  city: z.string().trim().max(100).nullish(),
  /** The place on the map. */
  latitude: z.number().min(-90).max(90).nullish(),
  longitude: z.number().min(-180).max(180).nullish(),
  // Opened by a tap in both clients, so nothing but a web page.
  website: z.union([z.literal(""), z.string().trim().max(500).regex(/^https?:\/\/[^\s/]+\.[^\s]+$/i, "Link musi zaczynać się od https://")]).nullish(),
};
export const gymPatchFields = { ...gymFields, name: gymFields.name.optional() };

const id = z.string().uuid();

export const createGymSchema = z.object({
  // Optional id made by the client: a retry of an offline create returns the same gym.
  body: z.object({ id: id.optional(), ...gymFields, isGlobal: z.boolean().optional() }),
});
export const updateGymSchema = z.object({ params: z.object({ id }), body: z.object(gymPatchFields) });
export const gymIdSchema = z.object({ params: z.object({ id }) });

export type CreateGymDto = z.infer<typeof createGymSchema>["body"];
export type UpdateGymDto = z.infer<typeof updateGymSchema>["body"];
