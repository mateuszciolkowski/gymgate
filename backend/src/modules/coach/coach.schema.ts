import { z } from "zod";
import { bodyWeight, exerciseTimed, hintSettings, trainingSettings, weeklyGoals } from "../auth/auth.schema.js";
import { alternativesIssue, alternativesSchema, supersetGroupsIssue, supersetGroupsSchema } from "../plan/plan.schema.js";

const uuid = z.string().uuid();
export const planKey = z.string().min(1).max(64);
const exerciseIds = z
  .array(uuid)
  .min(1, "Dodaj co najmniej jedno ćwiczenie")
  .max(50, "Plan może zawierać co najwyżej 50 ćwiczeń")
  .refine((ids) => new Set(ids).size === ids.length, "Ćwiczenia w planie nie mogą się powtarzać");

export const codeSchema = z.object({
  body: z.object({ code: z.string().trim().toUpperCase().min(1).max(20) }),
});

/** `weightAndGym` comes only from a client whose consent question names them (ADR 175). */
export const acceptSchema = z.object({ body: codeSchema.shape.body.extend({ weightAndGym: z.boolean().default(false) }) });

export const linkIdSchema = z.object({ params: z.object({ id: uuid }) });

export const sharingSchema = z.object({ params: z.object({ id: uuid }), body: z.object({ weightAndGym: z.boolean() }) });

export const seenSchema = z.object({ body: z.object({ ids: z.array(uuid).min(1).max(200) }) });

export const clientSchema = z.object({ params: z.object({ clientId: uuid }) });

export const clientPlanSchema = z.object({ params: z.object({ clientId: uuid, planKey }) });

export const activePlanSchema = z.object({ params: z.object({ clientId: uuid }), body: z.object({ planKey }) });

const daySchema = z
  .object({
    /** null = a new day. */
    id: uuid.nullable(),
    /** null = a one-day plan (its only "day"). */
    dayName: z.string().trim().min(1).max(40, "Nazwa dnia może mieć co najwyżej 40 znaków").nullable(),
    /** Used for a new day only; an existing one keeps its own. */
    shortName: z.string().max(50).nullable().optional(),
    dayOptional: z.boolean().default(false),
    exerciseIds,
    alternatives: alternativesSchema.default({}),
    supersetGroups: supersetGroupsSchema.default({}),
  })
  .superRefine((day, ctx) => {
    const issue = alternativesIssue(day.alternatives, day.exerciseIds) ?? supersetGroupsIssue(day.supersetGroups, day.exerciseIds);
    if (issue) ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
  });

export const publishBodySchema = z
  .object({
    /** null = a new plan. */
    planKey: planKey.nullable(),
    name: z.string().trim().min(3, "Nazwa planu musi mieć co najmniej 3 znaki").max(100, "Nazwa planu może mieć maksymalnie 100 znaków"),
    days: z.array(daySchema).min(1, "Plan musi mieć co najmniej jeden dzień").max(20, "Plan może mieć co najwyżej 20 dni"),
    /** The plan's rows as the coach loaded them: a difference means the trainee changed the plan meanwhile. */
    base: z.array(z.object({ id: uuid, updatedAt: z.coerce.date() })).max(50),
    activate: z.boolean().default(false),
  })
  .superRefine((body, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    const ids = body.days.flatMap((d) => (d.id ? [d.id] : []));
    if (new Set(ids).size !== ids.length) fail("Dni planu nie mogą się powtarzać");
    const names = body.days.map((d) => d.dayName?.toLocaleLowerCase("pl") ?? null);
    if (names.includes(null)) {
      if (names.length > 1) fail("Dzień planu musi mieć nazwę");
    } else {
      if (new Set(names).size !== names.length) fail("Nazwy dni w planie nie mogą się powtarzać");
      if (body.name.length > 60) fail("Nazwa planu może mieć maksymalnie 60 znaków");
    }
  });

export const publishSchema = z.object({ params: z.object({ clientId: uuid }), body: publishBodySchema });

export type PublishDto = z.infer<typeof publishBodySchema>;

/** Settings of another person (ADR 174): only what was changed, as `PATCH /api/auth/me` takes them. */
export const settingsBodySchema = z
  .object({ hintSettings, trainingSettings, weeklyGoals, exerciseTimed, defaultGymId: uuid.nullable(), bodyWeight })
  .partial()
  .refine((body) => Object.values(body).some((part) => part !== undefined), "Nic do zapisania");

export const clientSettingsSchema = z.object({ params: z.object({ clientId: uuid }), body: settingsBodySchema });

export type SettingsDto = z.infer<typeof settingsBodySchema>;

/** The coach's message at one exercise (ADR 177): always whole, so an empty one takes it back. */
const tipBodySchema = z.object({
  /** Kilograms, as in a set. */
  weight: z.number().positive().max(9999.99).nullable(),
  reps: z.number().int().positive().max(1000).nullable(),
  note: z.string().trim().max(500, "Uwaga może mieć co najwyżej 500 znaków").nullable(),
});

export const clientTipSchema = z.object({ params: z.object({ clientId: uuid, exerciseId: uuid }), body: tipBodySchema });

export type TipDto = z.infer<typeof tipBodySchema>;
