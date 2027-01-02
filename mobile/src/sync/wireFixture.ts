// Test fixture: copy of the push operation schema from backend/src/modules/sync/sync.schema.ts
// (mobile must not import backend code). Keep in sync with that file; used only by tests.
import { z } from "zod";
import { MUSCLE_GROUPS } from "../domain/muscleGroups";
import { EQUIPMENT, MUSCLES } from "../domain/muscles";

const iso = z.string().datetime({ offset: true });
const id = z.string().uuid();
const weight = z
  .union([z.number(), z.string().regex(/^\d+(\.\d+)?$/, "Invalid weight")])
  .transform((v) => Number(v))
  .pipe(z.number().nonnegative().max(9999.99));
const reps = z.number().int().nonnegative();
const durationSeconds = z.number().int().min(1).max(86_400).nullish();
const muscle = z.enum([...new Set([...MUSCLE_GROUPS.map((g) => g.value), ...MUSCLES.map((m) => m.value)])] as [string, ...string[]]);
const equipment = z.enum(EQUIPMENT.map((e) => e.value) as [string, ...string[]]);
const base = { opId: z.string(), at: iso };
const op = <T extends string, S extends z.ZodRawShape>(type: T, shape: S) =>
  z.strictObject({ ...base, type: z.literal(type), ...shape });

const repCount = z.number().int().min(1).max(50);
const repRange = z.object({ repMin: repCount, repMax: repCount }).refine((r) => r.repMax >= r.repMin);
const setCount = z.number().int().min(1).max(10);
const perExercise = <T extends z.ZodTypeAny>(value: T) => z.record(z.string().min(1).max(64), value);
const trainingSettings = z
  .strictObject({
    reserve: z.boolean(), warmUp: z.boolean(), plates: z.boolean(), restEnabled: z.boolean(), restSeconds: z.union([z.literal(60), z.literal(90), z.literal(120), z.literal(180)]),
    weightTracking: z.boolean(), weightStep: z.union([z.literal(1), z.literal(2.5), z.literal(5)]), statsUnit: z.enum(["kg", "lb"]),
  })
  .partial();
const hintSettings = z
  .strictObject({
    enabled: z.boolean(), repMin: repCount, repMax: repCount, extraSets: z.boolean(), addWeight: z.boolean(), addReps: z.boolean(), lighter: z.boolean(),
    pace: z.enum(["sure", "often"]), commonRange: repRange.nullable(), defaultSets: setCount, useBodyWeight: z.boolean(),
    ranges: perExercise(repRange.nullable()), sets: perExercise(setCount.nullable()), muted: perExercise(z.boolean()),
  })
  .partial();

const exerciseIds = (min = 1) =>
  z
    .array(z.string().uuid())
    .min(min)
    .max(50)
    .refine((ids) => new Set(ids).size === ids.length, "Exercise IDs must be unique");

// plan.schema.ts alternativesSchema (#295)
const alternatives = z.record(
  z.string().uuid(),
  z
    .array(z.string().uuid())
    .max(2)
    .refine((ids) => new Set(ids).size === ids.length),
);

// workout.schema.ts itemMachineFields, gymMachine.schema.ts gymMachineFields (#304)
const itemMachine = { gymMachineId: id.nullable().optional(), usualRatio: z.boolean().optional() };
const machineName = z.string().trim().min(1).max(40);
const machineUse = { station: z.string().trim().min(1).max(60).nullable().optional(), exerciseIds: z.array(id).max(100).optional(), sharedId: id.optional(), brand: z.string().trim().max(40).nullable().optional() };

// item.schema.ts supersetGroup (#341)
const supersetGroup = z.string().min(1).max(64);

// plan.schema.ts supersetGroupsSchema (#341): exerciseId -> group id; the server checks each group has exactly two exercises
const supersetGroups = z.record(z.string().uuid(), supersetGroup);

export const operationSchema = z.discriminatedUnion("type", [
  op("workout.create", {
    id,
    workoutDate: iso,
    workoutName: z.string().nullish(),
    gymName: z.string().nullish(),
    gymId: id.nullish(),
    workoutPlanId: id.nullish(),
    workoutPlanVersion: z.number().int().positive().nullish(),
    outsideGoal: z.boolean().optional(),
    startedAt: iso,
  }),
  op("workout.update", {
    id,
    workoutDate: iso.optional(),
    workoutName: z.string().nullable().optional(),
    gymName: z.string().nullable().optional(),
    gymId: id.nullish(),
    workoutNotes: z.string().nullable().optional(),
    durationSeconds: z.number().int().nonnegative().optional(),
    outsideGoal: z.boolean().optional(),
    startedAt: iso.optional(),
  }),
  op("workout.complete", { id, durationSeconds: z.number().int().nonnegative() }),
  op("workout.reopen", { id }),
  op("workout.delete", { id }),
  op("workout.skipPlanExercise", { id, exerciseId: id }),
  op("item.add", { id, workoutId: id, exerciseId: id, orderInWorkout: z.number().int().positive(), ...itemMachine, supersetGroup: supersetGroup.optional() }),
  op("item.update", { id, notes: z.string().nullable().optional(), ...itemMachine, supersetGroup: supersetGroup.nullable().optional() }),
  op("item.delete", { id }),
  op("set.add", { id, itemId: id, setNumber: z.number().int().positive(), weight, repetitions: reps, durationSeconds, warmUp: z.boolean().optional(), repsInReserve: z.number().int().min(0).max(4).nullable().optional() }),
  op("set.update", { id, weight: weight.optional(), repetitions: reps.optional(), durationSeconds, warmUp: z.boolean().optional(), repsInReserve: z.number().int().min(0).max(4).nullable().optional() }),
  op("set.delete", { id }),
  op("exercise.create", {
    id,
    name: z.string().min(1).max(200),
    muscleGroups: z.array(muscle).min(1),
    primaryMuscleGroups: z.array(muscle).optional(),
    muscles: z.array(muscle).min(1).optional(),
    primaryMuscles: z.array(muscle).optional(),
    equipment: equipment.nullable().optional(),
    compound: z.boolean().nullable().optional(),
    description: z.string().nullish(),
    isGlobal: z.boolean().optional(),
  }),
  op("exercise.update", {
    id,
    name: z.string().min(1).max(200).optional(),
    muscleGroups: z.array(muscle).min(1).optional(),
    primaryMuscleGroups: z.array(muscle).optional(),
    muscles: z.array(muscle).min(1).optional(),
    primaryMuscles: z.array(muscle).optional(),
    equipment: equipment.nullable().optional(),
    compound: z.boolean().nullable().optional(),
    description: z.string().nullable().optional(),
  }),
  op("exercise.delete", { id }),
  op("plan.create", {
    id,
    name: z.string().min(3).max(100),
    shortName: z.string().max(50).nullish(),
    exerciseIds: exerciseIds(),
    alternatives: alternatives.optional(),
    supersetGroups: supersetGroups.optional(),
    isPublic: z.boolean().default(false),
    isGlobal: z.boolean().optional(),
    audience: z.enum(["MALE", "FEMALE", "UNISEX"]).optional(),
    programId: z.string().min(1).max(64).nullable().optional(),
    programName: z.string().trim().min(1).max(60).nullable().optional(),
    dayName: z.string().trim().min(1).max(40).nullable().optional(),
    dayOrder: z.number().int().min(0).max(50).nullable().optional(),
    dayOptional: z.boolean().optional(),
    outsideGoal: z.boolean().optional(),
  }),
  op("plan.update", {
    id,
    name: z.string().min(3).max(100).optional(),
    shortName: z.string().max(50).nullable().optional(),
    exerciseIds: exerciseIds().optional(),
    alternatives: alternatives.optional(),
    supersetGroups: supersetGroups.optional(),
    isPublic: z.boolean().optional(),
    isGlobal: z.boolean().optional(),
    audience: z.enum(["MALE", "FEMALE", "UNISEX"]).optional(),
    programId: z.string().min(1).max(64).nullable().optional(),
    programName: z.string().trim().min(1).max(60).nullable().optional(),
    dayName: z.string().trim().min(1).max(40).nullable().optional(),
    dayOrder: z.number().int().min(0).max(50).nullable().optional(),
    dayOptional: z.boolean().optional(),
    outsideGoal: z.boolean().optional(),
  }),
  op("plan.newVersion", { id }),
  op("plan.delete", { id }),
  op("plan.duplicate", {
    id,
    sourceId: id,
    name: z.string().min(3).max(100),
    programId: z.string().min(1).max(64).optional(),
    programName: z.string().trim().min(1).max(60).nullable().optional(),
    outsideGoal: z.boolean().optional(),
  }),
  op("plan.favorite", { id }),
  op("plan.unfavorite", { id }),
  op("gym.create", {
    id,
    name: z.string().trim().min(1).max(200),
    street: z.string().trim().max(200).nullish(),
    city: z.string().trim().max(100).nullish(),
    isGlobal: z.boolean().optional(),
  }),
  op("gym.update", {
    id,
    name: z.string().trim().min(1).max(200).optional(),
    street: z.string().trim().max(200).nullish(),
    city: z.string().trim().max(100).nullish(),
    latitude: z.number().min(-90).max(90).nullish(),
    longitude: z.number().min(-180).max(180).nullish(),
  }),
  op("gym.delete", { id }),
  op("gymMachine.create", { id, gymId: id, name: machineName, ...machineUse, ordinary: z.boolean().optional() }),
  op("gymMachine.update", { id, name: machineName, ...machineUse }),
  op("gymMachine.delete", { id }),
  op("profile.setDefaultGym", { id, gymId: id.nullable() }),
  op("profile.setActivePlan", { id, planKey: z.string().min(1).max(64).nullable() }),
  op("profile.setBodyWeight", {
    id,
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    kg: z.number().min(20).max(400).refine((v) => Math.abs(v * 10 - Math.round(v * 10)) < 1e-9).nullable(),
  }),
  op("profile.setExerciseTimed", { id, exerciseId: id, timed: z.boolean() }),
  op("profile.setHintSettings", { id, hintSettings }),
  op("profile.setTrainingSettings", { id, trainingSettings }),
  op("profile.setWeeklyGoals", { id, weeklyGoals: z.array(z.object({ week: z.number().int().min(0), goal: z.number().int().min(1).max(7) })).min(1).max(500) }),
]).refine((o) => (o.type !== "set.add" && o.type !== "set.update") || o.durationSeconds != null || o.repetitions === undefined || o.repetitions > 0, "Podaj powtórzenia albo czas");
