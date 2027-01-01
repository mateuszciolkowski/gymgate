import { z } from "zod";
import { KINDS, type Kind } from "../activity/activity.actions.js";
import { planKey, publishBodySchema, settingsBodySchema } from "../coach/coach.schema.js";

export const usersSchema = z.object({ query: z.object({ q: z.string().trim().max(100).optional() }) });
const params = z.object({ userId: z.string().uuid() });
export const userSchema = z.object({ params });
export const publishSchema = z.object({ params, body: publishBodySchema });
export const settingsSchema = z.object({ params, body: settingsBodySchema });
export const activePlanSchema = z.object({ params, body: z.object({ planKey }) });
const password = z.string().min(1, "Podaj swoje hasło").max(200);
export const accountSchema = z.object({
  params,
  body: z.object({ firstName: z.string().trim().min(1, "Podaj imię").max(100), lastName: z.string().trim().max(100), password }),
});
export const emailSchema = z.object({ params, body: z.object({ newEmail: z.string().trim().email("Podaj poprawny e-mail").max(255), password }) });
/** `email` = the person's address typed by the admin, so the wrong account is not deleted by a slip. */
export const deletionSchema = z.object({ params, body: z.object({ email: z.string().trim().max(255), password }) });
export const userPlanSchema = z.object({ params: params.extend({ planKey }) });
/** The activity journal's filters (ADR 140); `after` = the last entry already shown. */
export const activitySchema = z.object({
  query: z.object({
    q: z.string().trim().max(100).optional(),
    kind: z.enum(Object.keys(KINDS) as [Kind, ...Kind[]]).optional(),
    client: z.enum(["PWA", "APP"]).optional(),
    from: z.string().datetime({ offset: true }).optional(),
    to: z.string().datetime({ offset: true }).optional(),
    after: z.string().uuid().optional(),
  }),
});
export type ActivityQuery = z.infer<typeof activitySchema>["query"];
