import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { BodyWeight } from "../domain/bodyWeight";
import type { PlanAudience, WorkoutPlan } from "../domain/types/workout";
import type { HintChange } from "../domain/hintSettings";
import type { CoachTips } from "../domain/coachTip";
import type { TrainingChange } from "../domain/trainingSettings";
import type { GoalPeriod } from "../domain/weeklyStreak";

// Timestamps are ISO-8601 UTC strings with milliseconds (what the server sends), so text order == time order.
// No foreign keys on purpose: cascades are done by repositories (PLAN 4.3) and pull may apply rows in any order.

export const workouts = sqliteTable(
  "workouts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    workoutDate: text("workout_date").notNull(),
    status: text("status", { enum: ["DRAFT", "COMPLETED"] }).notNull(),
    workoutName: text("workout_name"),
    gymName: text("gym_name"),
    /** Linked gym (ADR 018); null for none and for typed names. */
    gymId: text("gym_id"),
    location: text("location"),
    workoutNotes: text("workout_notes"),
    durationSeconds: integer("duration_seconds"),
    workoutPlanId: text("workout_plan_id"),
    /** Plan version the workout was done on (ADR 046); null = derived from the version dates (`workoutPlanVersionOf`). */
    workoutPlanVersion: integer("workout_plan_version"),
    /** Not used since ADR 130: every workout counts. Kept because installed builds and the sync have it. */
    outsideGoal: integer("outside_goal", { mode: "boolean" }).notNull().default(false),
    skippedPlanExerciseIds: text("skipped_plan_exercise_ids", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    /** The plan day the running workout started with, on this device only (ADR 074); null when finished or started elsewhere. */
    startPlan: text("start_plan", { mode: "json" }).$type<WorkoutPlan>(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("workouts_status_idx").on(t.status), index("workouts_plan_idx").on(t.workoutPlanId)],
);

export const workoutItems = sqliteTable(
  "workout_items",
  {
    id: text("id").primaryKey(),
    workoutId: text("workout_id").notNull(),
    exerciseId: text("exercise_id").notNull(),
    orderInWorkout: integer("order_in_workout").notNull(),
    notes: text("notes"),
    previousNote: text("previous_note"),
    /** The user's machine the exercise was done on (#304); null = the standard one of the workout's gym. */
    gymMachineId: text("gym_machine_id"),
    /** "Takie samo przełożenie jak zwykle": the user said this machine weighs like the reference (#304). */
    usualRatio: integer("usual_ratio", { mode: "boolean" }).notNull().default(false),
    /** Superset pair id (#341): two neighbouring exercises with the same value are a pair; null = not in a pair. */
    supersetGroup: text("superset_group"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("workout_items_workout_idx").on(t.workoutId), index("workout_items_exercise_idx").on(t.exerciseId)],
);

export const workoutSets = sqliteTable(
  "workout_sets",
  {
    id: text("id").primaryKey(),
    itemId: text("item_id").notNull(),
    setNumber: integer("set_number").notNull(),
    /** Decimal text exactly like the server ("62.5", "60"). Arithmetic is done in hundredths (domain/weight.ts). */
    weight: text("weight").notNull(),
    /** 0 in a timed set. */
    repetitions: integer("repetitions").notNull(),
    /** Seconds of a timed set (ADR 128); null = a set of repetitions. */
    durationSeconds: integer("duration_seconds"),
    /** A warm-up set (ADR 154): left out of records, kilograms, set counts and hints. */
    warmUp: integer("warm_up", { mode: "boolean" }).notNull().default(false),
    /** Repetitions left in reserve (ADR 157), 0 to 4, 4 = four or more; null = not said. */
    repsInReserve: integer("reps_in_reserve"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("workout_sets_item_idx").on(t.itemId)],
);

export const exercises = sqliteTable("exercises", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  muscleGroups: text("muscle_groups", { mode: "json" }).$type<string[]>().notNull(),
  /** Subset of muscleGroups the exercise mainly trains (ADR 017); empty until the server sends it. */
  primaryMuscleGroups: text("primary_muscle_groups", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  /** Detailed muscles and their primary subset (ADR 029); empty until the server sends them. */
  muscles: text("muscles", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  primaryMuscles: text("primary_muscles", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  equipment: text("equipment"),
  /** Same value = versions of one movement on other equipment. */
  familyId: text("family_id"),
  compound: integer("compound", { mode: "boolean" }),
  /** Measured in time by default (ADR 128); the person's own choice is in `profile.timed_exercises`. */
  timed: integer("timed", { mode: "boolean" }).notNull().default(false),
  description: text("description"),
  creatorUserId: text("creator_user_id"),
  photos: text("photos", { mode: "json" })
    .$type<Array<{ id: string; photoStage: string; photoUrl: string }>>()
    .notNull()
    .default(sql`'[]'`),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const plans = sqliteTable("plans", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  shortName: text("short_name"),
  creatorUserId: text("creator_user_id"),
  isPublic: integer("is_public", { mode: "boolean" }).notNull(),
  isFavorite: integer("is_favorite", { mode: "boolean" }).notNull().default(false),
  /** Version the plan is on (ADR 046); only "Utwórz nową wersję" raises it. */
  currentVersion: integer("current_version").notNull().default(1),
  /** Who a built-in plan is for (ADR 058); null on own plans. Comes only from the pull. */
  audience: text("audience").$type<PlanAudience>(),
  /** Plan with days (ADR 065): rows sharing programId are the days of one plan; all null on a one-day plan. */
  programId: text("program_id"),
  programName: text("program_name"),
  dayName: text("day_name"),
  dayOrder: integer("day_order"),
  /** Extra day (ADR 070): left out of the rotation, never "Zalecany dziś". */
  dayOptional: integer("day_optional", { mode: "boolean" }).notNull().default(false),
  /** Not used since ADR 130; kept like `workouts.outsideGoal`. */
  outsideGoal: integer("outside_goal", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const planItems = sqliteTable(
  "plan_items",
  {
    id: text("id").primaryKey(),
    planId: text("plan_id").notNull(),
    exerciseId: text("exercise_id").notNull(),
    orderInPlan: integer("order_in_plan").notNull(),
    /** Up to 2 exercises to do instead (#295); ids of deleted exercises may stay, readers skip them. */
    alternativeExerciseIds: text("alternative_exercise_ids", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
    /** Superset pair id (#341), copied to the workout item when the exercise is added from the plan. */
    supersetGroup: text("superset_group"),
  },
  (t) => [uniqueIndex("plan_items_plan_exercise_uq").on(t.planId, t.exerciseId)],
);

export const pendingNotes = sqliteTable(
  "pending_notes",
  {
    id: text("id").primaryKey(),
    exerciseId: text("exercise_id").notNull(),
    note: text("note").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [uniqueIndex("pending_notes_exercise_uq").on(t.exerciseId)],
);

/** Gyms the user can see: everyone's (creator null) and own (ADR 018). */
export const gyms = sqliteTable("gyms", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  street: text("street"),
  city: text("city"),
  latitude: real("latitude"),
  longitude: real("longitude"),
  website: text("website"),
  creatorUserId: text("creator_user_id"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

/** The user's own named machines inside a gym (#304), e.g. "Brama wąska". */
export const gymMachines = sqliteTable("gym_machines", {
  id: text("id").primaryKey(),
  gymId: text("gym_id").notNull(),
  name: text("name").notNull(),
  /** The machine of the items without `gymMachineId`: the row only gives it a name and a photo (ADR 165). */
  ordinary: integer("ordinary", { mode: "boolean" }).notNull().default(false),
  /** `stationOf` and the exercises the user picked (domain/myMachines.ts). */
  station: text("station"),
  exerciseIds: text("exercise_ids", { mode: "json" }).$type<string[]>().notNull().default([]),
  /** Small photo for lists, JPEG in base64; the full one is read on demand. */
  thumb: text("thumb"),
  /** Who made it (ADR 169). */
  brand: text("brand"),
  /** The ready machine it was picked from (ADR 167). */
  sharedId: text("shared_id"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

/** One row: the signed-in user (id = user id). */
export const profile = sqliteTable("profile", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  phone: text("phone"),
  isAdmin: integer("is_admin", { mode: "boolean" }).notNull().default(false),
  activeWorkoutId: text("active_workout_id"),
  /** Gym a new workout gets by itself (#249). */
  defaultGymId: text("default_gym_id"),
  /** Weekly goals over time (ADR 022); null = never set. */
  weeklyGoals: text("weekly_goals", { mode: "json" }).$type<GoalPeriod[]>(),
  /** Body weight log (ADR 038), `[{ date, kg }]` by date; null = never set. */
  bodyWeights: text("body_weights", { mode: "json" }).$type<BodyWeight[]>(),
  /** Active plan (ADR 067): programId of a plan with days or the id of a one-day plan; null = none. */
  activePlanKey: text("active_plan_key"),
  /** Own choice per exercise (ADR 128): true = time, false = repetitions; null = none. */
  timedExercises: text("timed_exercises", { mode: "json" }).$type<Record<string, boolean>>(),
  /** Settings of the weight hints (ADR 149), only what the person changed; null = never. */
  hintSettings: text("hint_settings", { mode: "json" }).$type<HintChange>(),
  /** Training settings (ADR 173), only what was set; null = never. */
  trainingSettings: text("training_settings", { mode: "json" }).$type<TrainingChange>(),
  /** What the coach asks for, per exercise (ADR 177); written by the server only. */
  coachTips: text("coach_tips", { mode: "json" }).$type<CoachTips>(),
});

// ---- sync tables (PLAN 4.2) ----

export const outbox = sqliteTable(
  "outbox",
  {
    seq: integer("seq").primaryKey({ autoIncrement: true }),
    opId: text("op_id").notNull().unique(),
    type: text("type").notNull(),
    /** Full flat wire operation `{ opId, type, at, ...fields }` as JSON. */
    payload: text("payload").notNull(),
    entity: text("entity", { enum: ["workout", "item", "set", "exercise", "plan", "gym", "gymMachine", "profile"] }).notNull(),
    entityId: text("entity_id").notNull(),
    createdAt: text("created_at").notNull(),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    state: text("state", { enum: ["pending", "rejected"] }).notNull().default("pending"),
  },
  (t) => [index("outbox_entity_idx").on(t.entity, t.entityId)],
);

/**
 * Feedback reports ("Zgłoś uwagę") written while the server could not be reached (#144); sent after the next
 * successful sync. Not a synced table: the server only receives them through POST /api/feedback.
 */
export const feedbackQueue = sqliteTable("feedback_queue", {
  id: text("id").primaryKey(),
  /** The POST /api/feedback body as JSON. */
  payload: text("payload").notNull(),
  createdAt: text("created_at").notNull(),
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
});

/** Single row (id = 1). */
export const syncState = sqliteTable("sync_state", {
  id: integer("id").primaryKey(),
  cursor: text("cursor"),
  /** Set when the first full pull finished. */
  initialPullAt: text("initial_pull_at"),
  /** serverTime - deviceTime in ms, from the last server response. */
  clockOffsetMs: integer("clock_offset_ms").notNull().default(0),
  lastSyncAt: text("last_sync_at"),
  /** Epoch ms of the last timestamp the clock handed out; the next one is always later (sync/clock.ts). */
  lastIssuedAtMs: integer("last_issued_at_ms"),
});

export const syncIssues = sqliteTable("sync_issues", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  opId: text("op_id").notNull(),
  type: text("type").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id").notNull(),
  /** The rejected operation (flat wire JSON) so the user can fix and resend it. */
  payload: text("payload").notNull(),
  code: text("code"),
  error: text("error").notNull(),
  /** Server-side row at the time of rejection (JSON) or null. */
  current: text("current"),
  status: text("status", { enum: ["open", "resolved"] }).notNull().default("open"),
  createdAt: text("created_at").notNull(),
});
