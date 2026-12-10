import { z } from "zod";

export const planTabSchema = z.enum(["mine", "builtin", "community"]);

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
    isPublic: z.boolean().default(false),
    isGlobal: z.boolean().optional(),
  }),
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
    isPublic: z.boolean().optional(),
    isGlobal: z.boolean().optional(),
  }),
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
