import { z } from "zod";

/** Characters of base64, about 375 kB of JPEG; both clients make the photo smaller than that. */
export const MAX_IMAGE_CHARS = 500_000;

const params = z.object({ exerciseId: z.string().uuid(), gymId: z.string().uuid() });
/** A JPEG in base64; also for the exercise photos of the admin panel. */
export const imageSchema = z
  .string()
  .max(MAX_IMAGE_CHARS, "Zdjęcie jest za duże")
  // "/9j/" is how the first bytes of every JPEG look in base64.
  .regex(/^\/9j\/[A-Za-z0-9+/]+={0,2}$/, "Zdjęcie musi być w formacie JPEG");

export const gymPhotoKeySchema = z.object({ params });
export const saveGymPhotoSchema = z.object({ params, body: z.object({ image: imageSchema }) });

export type GymPhotoKey = z.infer<typeof params>;
