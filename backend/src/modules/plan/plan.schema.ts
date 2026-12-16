import { z } from "zod";

export const planTabSchema = z.enum(["mine", "builtin", "community"]);

export const MAX_ALTERNATIVES = 2;

/**
 * Alternatives per plan exercise (#295): plan exerciseId -> up to two other exercise ids. Omitted on an update, the
 * alternatives of the exercises that stay in the plan are kept, so older app builds never wipe them.
 */
export const alternativesSchema = z.record(
  z.string().uuid(),
  z
    .array(z.string().uuid())
    .max(MAX_ALTERNATIVES, `Ćwiczenie może mieć co najwyżej ${MAX_ALTERNATIVES} alternatywy`)
    .refine((ids) => new Set(ids).size === ids.length, "Alternatywy nie mogą się powtarzać"),
);

/** Alternatives may only name exercises of the plan as keys, and never the exercise itself. */
export function alternativesIssue(
  alternatives: Record<string, string[]> | undefined,
  exerciseIds: string[] | undefined,
): string | null {
  if (!alternatives) return null;
  for (const [exerciseId, ids] of Object.entries(alternatives)) {
    if (exerciseIds && !exerciseIds.includes(exerciseId)) return "Alternatywa dotyczy ćwiczenia spoza planu";
    if (ids.includes(exerciseId)) return "Ćwiczenie nie może być swoją alternatywą";
  }
  return null;
}

const refineAlternatives = (
  body: { alternatives?: Record<string, string[]> | undefined; exerciseIds?: string[] | undefined },
  ctx: z.RefinementCtx,
) => {
  const issue = alternativesIssue(body.alternatives, body.exerciseIds);
  if (issue) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["alternatives"], message: issue });
};

export const createPlanSchema = z.object({
  body: z.object({
    name: z
      .string()
      .min(3, "Nazwa musi mieć co najmniej 3 znaki")
      .max(100, "Nazwa może mieć co najwyżej 100 znaków"),
    shortName: z.string().max(50).nullable().optional(),
    exerciseIds: z
      .array(z.string().uuid())
      .min(1, "Dodaj co najmniej jedno ćwiczenie")
      .max(50, "Plan może zawierać co najwyżej 50 ćwiczeń")
      .refine(
        (ids) => new Set(ids).size === ids.length,
        "Ćwiczenia w planie nie mogą się powtarzać",
      ),
    alternatives: alternativesSchema.optional(),
    isPublic: z.boolean().default(false),
    isGlobal: z.boolean().optional(),
  }).superRefine(refineAlternatives),
});

export const updatePlanSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
  }),
  body: z.object({
    name: z.string().min(3).max(100).optional(),
    shortName: z.string().max(50).nullable().optional(),
    exerciseIds: z
      .array(z.string().uuid())
      .min(1)
      .max(50)
      .refine((ids) => new Set(ids).size === ids.length, "Ćwiczenia w planie nie mogą się powtarzać")
      .optional(),
    alternatives: alternativesSchema.optional(),
    isPublic: z.boolean().optional(),
    isGlobal: z.boolean().optional(),
  }).superRefine(refineAlternatives),
});

export const getPlanSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
  }),
});

export const listPlansSchema = z.object({
  query: z.object({
    tab: planTabSchema.default("mine"),
  }),
});

export type PlanTab = z.infer<typeof planTabSchema>;
export type CreatePlanDto = z.infer<typeof createPlanSchema>["body"];
export type UpdatePlanDto = z.infer<typeof updatePlanSchema>["body"];
