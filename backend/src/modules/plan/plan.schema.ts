import { z } from "zod";
import { PlanAudience } from "@prisma/client";

export const planTabSchema = z.enum(["mine", "builtin", "community"]);

export const MAX_ALTERNATIVES = 2;

/** "Dla kogo" of a plan (ADR 058, ADR 060); omitted on an update, the stored value stays. */
export const planAudienceSchema = z.nativeEnum(PlanAudience);

/**
 * A plan with days (ADR 065): rows sharing `programId` are the days of one plan named `programName`; each row is a day
 * (`dayName`, `dayOrder`). All optional and nullable; omitted on update keeps the stored value (old clients send none).
 */
export const planDayFields = {
  // A group key, not necessarily a v4 UUID: built-in plans use md5 of the name (migration 20261220150000).
  programId: z.string().min(1).max(64).nullable().optional(),
  programName: z.string().trim().min(1).max(60, "Nazwa planu może mieć co najwyżej 60 znaków").nullable().optional(),
  dayName: z.string().trim().min(1).max(40, "Nazwa dnia może mieć co najwyżej 40 znaków").nullable().optional(),
  dayOrder: z.number().int().min(0).max(50).nullable().optional(),
  // ADR 070: an extra day, outside the rotation; omitted keeps the stored value.
  dayOptional: z.boolean().optional(),
  // ADR 125: new workouts do not count towards the weekly goal; stored on every day of the plan. Omitted keeps the stored value.
  outsideGoal: z.boolean().optional(),
};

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

/**
 * Supersets per plan exercise (#341): plan exerciseId -> group id; the two exercises of a pair share one id. Omitted on
 * an update, the groups of the exercises that stay in the plan are kept, so older app builds never wipe them.
 */
export const supersetGroupsSchema = z.record(z.string().uuid(), z.string().min(1).max(64));

/** Superset groups may only name exercises of the plan, and each group holds exactly two exercises. */
export function supersetGroupsIssue(
  supersetGroups: Record<string, string> | undefined,
  exerciseIds: string[] | undefined,
): string | null {
  if (!supersetGroups) return null;
  const counts = new Map<string, number>();
  for (const [exerciseId, group] of Object.entries(supersetGroups)) {
    if (exerciseIds && !exerciseIds.includes(exerciseId)) return "Superseria dotyczy ćwiczenia spoza planu";
    counts.set(group, (counts.get(group) ?? 0) + 1);
  }
  if ([...counts.values()].some((n) => n !== 2)) return "Superseria łączy dokładnie dwa ćwiczenia";
  return null;
}

const refineSupersets = (
  body: { supersetGroups?: Record<string, string> | undefined; exerciseIds?: string[] | undefined },
  ctx: z.RefinementCtx,
) => {
  const issue = supersetGroupsIssue(body.supersetGroups, body.exerciseIds);
  if (issue) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["supersetGroups"], message: issue });
};

const refinePlanItems = (
  body: {
    alternatives?: Record<string, string[]> | undefined;
    supersetGroups?: Record<string, string> | undefined;
    exerciseIds?: string[] | undefined;
  },
  ctx: z.RefinementCtx,
) => {
  refineAlternatives(body, ctx);
  refineSupersets(body, ctx);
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
    supersetGroups: supersetGroupsSchema.optional(),
    isPublic: z.boolean().default(false),
    isGlobal: z.boolean().optional(),
    audience: planAudienceSchema.optional(),
    ...planDayFields,
  }).superRefine(refinePlanItems),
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
    supersetGroups: supersetGroupsSchema.optional(),
    isPublic: z.boolean().optional(),
    isGlobal: z.boolean().optional(),
    audience: planAudienceSchema.optional(),
    ...planDayFields,
    /** `updatedAt` of the plan the edit started from (ADR 182): another one now is a 409. Omitted (older clients), nothing is checked. */
    expectedUpdatedAt: z.coerce.date().optional(),
  }).superRefine(refinePlanItems),
});

export const getPlanSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
  }),
});

/** Copy of a plan; `name` (optional, #402) names the copy, otherwise "<name> (kopia)". */
export const duplicatePlanSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
  }),
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(3, "Nazwa musi mieć co najmniej 3 znaki")
        .max(100, "Nazwa może mieć co najwyżej 100 znaków")
        .optional(),
      /** Copying a whole plan with days (ADR 065): the copy's group and its name; the day name and order are copied. */
      programId: z.string().min(1).max(64).optional(),
      programName: planDayFields.programName,
      /** ADR 125; omitted, the copy has the source's value. */
      outsideGoal: planDayFields.outsideGoal,
    })
    .optional(),
});

export const listPlansSchema = z.object({
  query: z.object({
    tab: planTabSchema.default("mine"),
  }),
});

export type PlanTab = z.infer<typeof planTabSchema>;
export type CreatePlanDto = z.infer<typeof createPlanSchema>["body"];
export type UpdatePlanDto = z.infer<typeof updatePlanSchema>["body"];
