import { z } from "zod";
import { planKey, publishBodySchema } from "../coach/coach.schema.js";

export const usersSchema = z.object({ query: z.object({ q: z.string().trim().max(100).optional() }) });
const params = z.object({ userId: z.string().uuid() });
export const userSchema = z.object({ params });
export const publishSchema = z.object({ params, body: publishBodySchema });
export const activePlanSchema = z.object({ params, body: z.object({ planKey }) });
export const userPlanSchema = z.object({ params: params.extend({ planKey }) });
