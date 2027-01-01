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

/** What an admin decided about a report; GitHub keeps it as the issue's state (ADR 176). */
export const REPORT_STATUSES = ["OPEN", "DONE", "REJECTED"] as const;
/** An admin may describe a report at more length than its author. */
const MAX_REPORT_LENGTH = 10_000;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export const reportsSchema = z.object({ query: z.object({ state: z.enum(["open", "closed"]).default("open"), page: z.coerce.number().int().min(1).max(1000).default(1) }) });
export const reportChangeSchema = z.object({
  params: z.object({ number: z.coerce.number().int().positive() }),
  body: z
    .object({
      status: z.enum(REPORT_STATUSES),
      message: z.string().trim().min(3, "Opisz uwagę (co najmniej 3 znaki)").max(MAX_REPORT_LENGTH, `Opis może mieć najwyżej ${MAX_REPORT_LENGTH} znaków`),
    })
    .partial()
    .refine((b) => b.status !== undefined || b.message !== undefined, "Brak zmian"),
});
export type ReportChange = z.infer<typeof reportChangeSchema>["body"];
