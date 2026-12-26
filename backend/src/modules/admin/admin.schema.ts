import { z } from "zod";

export const usersSchema = z.object({ query: z.object({ q: z.string().trim().max(100).optional() }) });
export const userSchema = z.object({ params: z.object({ userId: z.string().uuid() }) });
