import { z } from "zod";
import { Equipment, MuscleGroup } from "@prisma/client";
import { bodyWeight, exerciseTimed, hintSettings, trainingSettings, weeklyGoals } from "../auth/auth.schema.js";
import { gymFields, gymPatchFields } from "../gym/gym.schema.js";
import { alternativesSchema, planAudienceSchema, planDayFields, supersetGroupsSchema } from "../plan/plan.schema.js";
import { gymMachineFields, gymMachineOrdinary, gymMachineUse } from "../gym-machine/gymMachine.schema.js";
import { itemMachineFields, REPS_OR_TIME, repsOrTime, repsInReserve, setDuration } from "../workout/workout.schema.js";

/** Max operations per push request (PLAN 5.3). */
export const MAX_PUSH_OPS = 100;

/**
 * Envelope only: a malformed single operation must be REJECTED individually
 * (result per operation), not fail the whole request, so the per-type payload
 * is validated later by `parseOperation`.
 */
export const pushSchema = z.object({
  body: z.object({
    deviceId: z.string().min(1).max(128),
    ops: z
      .array(
        z.looseObject({
          opId: z.string().min(1).max(64),
          type: z.string().max(64),
        }),
      )
      .min(1, "Wymagana jest co najmniej jedna operacja")
      .max(MAX_PUSH_OPS, `Co najwyżej ${MAX_PUSH_OPS} operacji w jednym żądaniu`),
  }),
});

export type PushBody = z.infer<typeof pushSchema>["body"];

/** GET /api/sync/pull: no params = snapshot page 1; `snapshotToken` = next snapshot page; `cursor` = incremental. */
export const pullSchema = z.object({
  query: z
    .object({
      cursor: z.string().min(1).max(100).optional(),
      snapshotToken: z.string().min(1).max(500).optional(),
      /** "1": also the named ordinary machines (ADR 165); a build that does not ask does not know them. */
      ordinaryMachines: z.literal("1").optional(),
    })
    .refine((q) => !(q.cursor && q.snapshotToken), "Podaj cursor albo snapshotToken, nie oba"),
});

export type PullQuery = z.infer<typeof pullSchema>["query"];

const iso = z.string().datetime({ offset: true });
const id = z.string().uuid();
// Decimal(6,2) on the server; the device may send a number or a decimal string.
const weight = z
  .union([z.number(), z.string().regex(/^\d+(\.\d+)?$/, "Nieprawidłowy ciężar")])
  .transform((v) => Number(v))
  .pipe(z.number().nonnegative().max(9999.99));
// Postgres INT4 columns: an out-of-range value must be rejected per operation, not crash the whole push.
const int4 = z.number().int().max(2_147_483_647);
const reps = int4.nonnegative().max(10_000); // 0 only with durationSeconds, see the refinement below

const base = { opId: z.string(), at: iso };

const op = <T extends string, S extends z.ZodRawShape>(type: T, shape: S) =>
  z.object({ ...base, type: z.literal(type), ...shape });

export const operationSchema = z.discriminatedUnion("type", [
  op("workout.create", {
    id,
    workoutDate: iso,
    workoutName: z.string().nullish(),
    gymName: z.string().nullish(),
    gymId: id.nullish(),
    workoutPlanId: id.nullish(),
    workoutPlanVersion: int4.positive().nullish(),
    // ADR 125; omitted (older builds) = the plan's value.
    outsideGoal: z.boolean().optional(),
    startedAt: iso,
  }),
  op("workout.update", {
    id,
    workoutDate: iso.optional(),
    workoutName: z.string().nullable().optional(),
    gymName: z.string().nullable().optional(),
    gymId: id.nullable().optional(),
    workoutNotes: z.string().nullable().optional(),
    durationSeconds: int4.nonnegative().optional(),
    outsideGoal: z.boolean().optional(),
    startedAt: iso.optional(),
  }),
  op("workout.complete", { id, durationSeconds: int4.nonnegative() }),
  op("workout.reopen", { id }),
  op("workout.delete", { id }),
  op("workout.skipPlanExercise", { id, exerciseId: id }),
  op("item.add", { id, workoutId: id, exerciseId: id, orderInWorkout: int4.positive(), ...itemMachineFields }),
  // Only the fields sent change (#304: older builds always send notes, newer may send only the machine).
  op("item.update", { id, notes: z.string().nullable().optional(), ...itemMachineFields }),
  op("item.delete", { id }),
  op("set.add", { id, itemId: id, setNumber: int4.positive(), weight, repetitions: reps, durationSeconds: setDuration, warmUp: z.boolean().optional(), repsInReserve }),
  op("set.update", { id, weight: weight.optional(), repetitions: reps.optional(), durationSeconds: setDuration, warmUp: z.boolean().optional(), repsInReserve }),
  op("set.delete", { id }),
  op("exercise.create", {
    id,
    name: z.string().min(1, "Nazwa jest wymagana").max(200),
    muscleGroups: z.array(z.nativeEnum(MuscleGroup)).min(1, "Wybierz co najmniej jedną partię mięśni"),
    primaryMuscleGroups: z.array(z.nativeEnum(MuscleGroup)).optional(),
    // ADR 029: detailed muscles win over the legacy groups when sent.
    muscles: z.array(z.nativeEnum(MuscleGroup)).min(1).optional(),
    primaryMuscles: z.array(z.nativeEnum(MuscleGroup)).optional(),
    equipment: z.nativeEnum(Equipment).nullable().optional(),
    compound: z.boolean().nullable().optional(),
    description: z.string().nullish(),
    isGlobal: z.boolean().optional(),
  }),
  op("exercise.update", {
    id,
    name: z.string().min(1).max(200).optional(),
    muscleGroups: z.array(z.nativeEnum(MuscleGroup)).min(1).optional(),
    primaryMuscleGroups: z.array(z.nativeEnum(MuscleGroup)).optional(),
    muscles: z.array(z.nativeEnum(MuscleGroup)).min(1).optional(),
    primaryMuscles: z.array(z.nativeEnum(MuscleGroup)).optional(),
    equipment: z.nativeEnum(Equipment).nullable().optional(),
    compound: z.boolean().nullable().optional(),
    description: z.string().nullable().optional(),
  }),
  op("exercise.delete", { id }),
  // Same limits as createPlanSchema / updatePlanSchema (plan.schema.ts).
  op("plan.create", {
    id,
    name: z.string().min(3, "Nazwa musi mieć co najmniej 3 znaki").max(100, "Nazwa może mieć co najwyżej 100 znaków"),
    shortName: z.string().max(50).nullish(),
    exerciseIds: z
      .array(z.string().uuid())
      .min(1, "Dodaj co najmniej jedno ćwiczenie")
      .max(50, "Plan może zawierać co najwyżej 50 ćwiczeń")
      .refine((ids) => new Set(ids).size === ids.length, "Ćwiczenia w planie nie mogą się powtarzać"),
    alternatives: alternativesSchema.optional(),
    supersetGroups: supersetGroupsSchema.optional(),
    isPublic: z.boolean().default(false),
    isGlobal: z.boolean().optional(),
    audience: planAudienceSchema.optional(),
    ...planDayFields,
  }),
  op("plan.update", {
    id,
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
  }),
  // ADR 046: starts version currentVersion+1 (same permission as plan.update).
  op("plan.newVersion", { id }),
  op("plan.delete", { id }),
  op("plan.duplicate", {
    id,
    sourceId: id,
    name: z.string().min(3).max(100),
    // Copying a whole plan with days (ADR 065).
    programId: z.string().min(1).max(64).optional(),
    programName: planDayFields.programName,
    outsideGoal: planDayFields.outsideGoal,
  }),
  op("plan.favorite", { id }),
  op("plan.unfavorite", { id }),
  op("gym.create", { id, ...gymFields, isGlobal: z.boolean().optional() }),
  op("gym.update", { id, ...gymPatchFields }),
  op("gym.delete", { id }),
  op("gymMachine.create", { id, gymId: id, ...gymMachineFields, ...gymMachineUse, ...gymMachineOrdinary }),
  op("gymMachine.update", { id, ...gymMachineFields, ...gymMachineUse }),
  op("gymMachine.delete", { id }),
  // `id` = the account itself, so a rejection can return the current profile.
  op("profile.setDefaultGym", { id, gymId: id.nullable() }),
  op("profile.setWeeklyGoals", { id, weeklyGoals }),
  // ADR 067: the active plan (programId of a plan with days, or a plan id); null clears it.
  op("profile.setActivePlan", { id, planKey: z.string().min(1).max(64).nullable() }),
  op("profile.setBodyWeight", { id, ...bodyWeight.shape }),
  op("profile.setExerciseTimed", { id, ...exerciseTimed.shape }),
  op("profile.setHintSettings", { id, hintSettings }),
  op("profile.setTrainingSettings", { id, trainingSettings }),
]).refine((o) => (o.type !== "set.add" && o.type !== "set.update") || repsOrTime(o), REPS_OR_TIME);

export type Operation = z.infer<typeof operationSchema>;
export type OperationType = Operation["type"];
export type OpOf<T extends OperationType> = Extract<Operation, { type: T }>;

export type OpStatus = "applied" | "duplicate" | "superseded" | "rejected";

export interface OpResult {
  opId: string;
  status: OpStatus;
  /** Machine-readable reason for `rejected` (validation, not_found, forbidden, conflict, bad_request, ...). */
  code?: string;
  error?: string;
  /** Server-side state of the record (null = absent / not visible). Only for rejected / superseded. */
  current?: unknown;
}

/** What the PWA has: workout id to the version the server gave it (ADR 150). */
export const changedWorkoutsSchema = z.object({ body: z.object({ known: z.record(z.string().max(64), z.string().max(64)) }) });
export type ChangedWorkoutsBody = z.infer<typeof changedWorkoutsSchema>["body"];
