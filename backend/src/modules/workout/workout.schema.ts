import { z } from "zod";
import { changeAgeMs } from "./changeTime.js";

// Same bounds as the sync push schema (sync.schema.ts): Decimal(6,2) weight and INT4 columns.
// Without them an out-of-range value reached Postgres and came back as a 500.
const INT4_MAX = 2_147_483_647;
const weight = z.number().nonnegative().max(9999.99);
const reps = z.number().int().nonnegative().max(10_000);
/** Seconds of a timed set (ADR 128); null / omitted = a set of repetitions. Shared with sync push. */
export const setDuration = z.number().int().positive().max(86_400).nullish();
/** Repetitions left in reserve (ADR 157): 4 = four or more, null = not said. Shared with sync push. */
export const repsInReserve = z.number().int().min(0).max(4).nullable().optional();
/** 0 repetitions only in a timed set. */
export const repsOrTime = (set: { repetitions?: number | undefined; durationSeconds?: number | null | undefined }) =>
  set.repetitions !== 0 || set.durationSeconds != null;
export const REPS_OR_TIME = { message: "Podaj powtórzenia albo czas", path: ["repetitions"] };
const order = z.number().int().positive().max(INT4_MAX);

/** Gym machine link of a workout item (#304); shared by REST and sync push. */
export const itemMachineFields = {
  gymMachineId: z.string().uuid().nullable().optional(),
  usualRatio: z.boolean().optional(),
  // Superset (#341): the two exercises of a pair share this id; null unlinks.
  supersetGroup: z.string().min(1).max(64).nullable().optional(),
};

const createWorkoutBody = z.object({
  changeAgeMs,
  workoutDate: z.string().datetime().optional(),
  workoutName: z.string().optional(),
  gymName: z.string().optional(),
  gymId: z.string().uuid().nullish(),
  location: z.string().optional(),
  workoutNotes: z.string().optional(),
  workoutPlanId: z.string().uuid().optional(),
  // Plan version the workout is done on; the server fills the plan's current one when omitted (ADR 046).
  workoutPlanVersion: z.number().int().positive().max(2_147_483_647).optional(),
  // Outside the weekly goal (ADR 125); omitted = the plan's value, without a plan it counts.
  outsideGoal: z.boolean().optional(),
  // ID wygenerowany po stronie klienta (offline-sync) — używany do deduplikacji
  // przy retry po timeout/utracie odpowiedzi.
  clientId: z.string().max(64).optional(),
  // When the workout really began: the PWA sends it for one started offline, else the timer restarts at the sync.
  startedAt: z.string().datetime().optional(),
});

export const createWorkoutSchema = z.object({
  body: createWorkoutBody,
});

// PATCH also accepts a date-only value (YYYY-MM-DD): the PWA edit modal sends it (B1).
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Nieprawidłowa data");

const updateWorkoutBody = z.object({
  changeAgeMs,
  workoutDate: z.union([z.string().datetime(), dateOnly]).optional(),
  status: z.enum(["DRAFT", "COMPLETED"]).optional(),
  workoutName: z.string().optional(),
  gymName: z.string().optional(),
  gymId: z.string().uuid().nullish(),
  location: z.string().optional(),
  workoutNotes: z.string().optional(),
  durationSeconds: z.number().int().nonnegative().max(INT4_MAX).optional(),
  outsideGoal: z.boolean().optional(),
  // A corrected start, stored as createdAt.
  startedAt: z.string().datetime().optional(),
});

export const updateWorkoutSchema = z.object({
  body: updateWorkoutBody,
});

const addExerciseToWorkoutBody = z.object({
  changeAgeMs,
  exerciseId: z.string().uuid(),
  orderInWorkout: order.optional(),
  notes: z.string().optional(),
  // ID wygenerowany po stronie klienta (offline-sync) — używany do deduplikacji
  // przy retry po timeout/utracie odpowiedzi.
  clientId: z.string().max(64).optional(),
  ...itemMachineFields,
});

export const addExerciseToWorkoutSchema = z.object({
  body: addExerciseToWorkoutBody,
  params: z.object({
    workoutId: z.string().uuid(),
  }),
});

const updateWorkoutItemBody = z.object({
  changeAgeMs,
  orderInWorkout: order.optional(),
  notes: z.string().optional(),
  ...itemMachineFields,
});

export const updateWorkoutItemSchema = z.object({
  body: updateWorkoutItemBody,
  params: z.object({
    itemId: z.string().uuid(),
  }),
});

const createWorkoutSetBody = z.object({
  changeAgeMs,
  weight,
  repetitions: reps,
  durationSeconds: setDuration,
  warmUp: z.boolean().optional(),
  repsInReserve,
  setNumber: order.optional(),
  // ID wygenerowany po stronie klienta (offline-sync) — używany do deduplikacji
  // przy retry po timeout/utracie odpowiedzi.
  clientId: z.string().max(64).optional(),
}).refine(repsOrTime, REPS_OR_TIME);

export const createWorkoutSetSchema = z.object({
  body: createWorkoutSetBody,
  params: z.object({
    itemId: z.string().uuid(),
  }),
});

const updateWorkoutSetBody = z.object({
  changeAgeMs,
  weight: weight.optional(),
  repetitions: reps.optional(),
  durationSeconds: setDuration,
  warmUp: z.boolean().optional(),
  repsInReserve,
}).refine(repsOrTime, REPS_OR_TIME);

export const updateWorkoutSetSchema = z.object({
  body: updateWorkoutSetBody,
  params: z.object({
    setId: z.string().uuid(),
  }),
});

export const getWorkoutsQuerySchema = z.object({
  query: z.object({
    status: z.enum(["DRAFT", "COMPLETED"]).optional(),
    limit: z
      .string()
      .transform(Number)
      .pipe(z.number().int().positive())
      .optional(),
    offset: z
      .string()
      .transform(Number)
      .pipe(z.number().int().nonnegative())
      .optional(),
  }),
});

const getStatsProgressionQuery = z.object({
  metric: z.enum(["maxSetWeight", "volume"]).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export const getStatsOverviewSchema = z.object({
  query: z.object({}),
});

export const getStatsProgressionSchema = z.object({
  params: z.object({
    exerciseId: z.string().uuid(),
  }),
  query: getStatsProgressionQuery,
});

export const skipPlanExerciseSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
  }),
  body: z.object({
    exerciseId: z.string().uuid(),
    changeAgeMs,
  }),
});

export const nextFromPlanSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
  }),
});

export type SkipPlanExerciseDto = z.infer<typeof skipPlanExerciseSchema>["body"];

export type CreateWorkoutDto = z.infer<typeof createWorkoutBody>;
export type UpdateWorkoutDto = z.infer<typeof updateWorkoutBody>;
export type AddExerciseToWorkoutDto = z.infer<typeof addExerciseToWorkoutBody>;
export type UpdateWorkoutItemDto = z.infer<typeof updateWorkoutItemBody>;
export type CreateWorkoutSetDto = z.infer<typeof createWorkoutSetBody>;
export type UpdateWorkoutSetDto = z.infer<typeof updateWorkoutSetBody>;
export type GetWorkoutsQuery = z.infer<typeof getWorkoutsQuerySchema>["query"];
export type GetStatsProgressionQuery = z.infer<typeof getStatsProgressionQuery>;
