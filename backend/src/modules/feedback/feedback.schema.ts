import { z } from "zod";

export const FEEDBACK_TYPES = ["BUG", "IDEA", "OTHER"] as const;
export const MAX_FEEDBACK_LENGTH = 2000;

export const createFeedbackSchema = z.object({
  body: z.object({
    type: z.enum(FEEDBACK_TYPES),
    message: z
      .string()
      .trim()
      .min(3, "Opisz uwagę (co najmniej 3 znaki)")
      .max(MAX_FEEDBACK_LENGTH, `Uwaga może mieć najwyżej ${MAX_FEEDBACK_LENGTH} znaków`),
    context: z.object({
      client: z.enum(["pwa", "app"]),
      appVersion: z.string().trim().max(50).optional(),
      platform: z.string().trim().max(200).optional(),
      screen: z.string().trim().max(100).optional(),
    }),
  }),
});

export type CreateFeedbackInput = z.infer<typeof createFeedbackSchema>["body"];
