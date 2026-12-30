export type WorkoutStatus = "DRAFT" | "COMPLETED";

export type MuscleGroup =
  | "CHEST"
  | "BACK"
  | "LEGS"
  | "SHOULDERS"
  | "BICEPS"
  | "TRICEPS"
  | "ABS"
  | "FOREARMS"
  | "OBLIQUES"
  | "LOWER_BACK"
  | "QUADS"
  | "HAMSTRINGS"
  | "GLUTES"
  | "CALVES"
  | "ADDUCTORS"
  | "HIP_FLEXORS"
  | "TRAPS"
  | "LATS"
  | "MIDDLE_BACK"
  | "NECK"
  | "FULL_BODY";

export interface WorkoutSet {
  id: string;
  /** Temp id the PWA created the set with (echoed by the API); see `clientKey`. */
  clientId?: string | null;
  itemId: string;
  setNumber: number;
  weight: string; // Decimal from backend comes as string
  /** 0 in a timed set. */
  repetitions: number;
  /** Seconds of a timed set (ADR 128); null or missing = repetitions. */
  durationSeconds?: number | null;
  /** Left out of records, kilograms, set counts and hints (ADR 154). */
  warmUp?: boolean;
  /** Repetitions left in reserve (ADR 157), 4 = four or more; null or missing = not said. */
  repsInReserve?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutItem {
  id: string;
  /** Temp id the PWA created the item with (echoed by the API); unlike `id` it never changes, see `clientKey`. */
  clientId?: string | null;
  workoutId: string;
  exerciseId: string;
  orderInWorkout: number;
  notes?: string | null;
  previousNote?: string | null;
  /** Named machine of the set (#304); null or missing = the standard machine of the gym. */
  gymMachineId?: string | null;
  /** "Takie samo przełożenie jak zwykle" (#304): the machine counts as the reference setup. */
  usualRatio?: boolean;
  /** Superset (#341): two neighbouring exercises share a group id (see utils/superset.ts); null or missing = none. */
  supersetGroup?: string | null;
  createdAt: string;
  updatedAt: string;
  exercise: {
    id: string;
    name: string;
    muscleGroups: string[];
    /** Primary groups (ADR 017); missing on rows not refreshed yet. */
    primaryMuscleGroups?: string[];
    /** Detailed muscles and their primary subset (ADR 029); read through exerciseMuscles() / exercisePrimaryMuscles(). */
    muscles?: string[];
    primaryMuscles?: string[];
    equipment?: string | null;
    familyId?: string | null;
    description?: string | null;
    photos?: Array<{
      id: string;
      photoStage: string;
      photoUrl: string;
    }>;
  };
  sets: WorkoutSet[];
}

export interface Workout {
  id: string;
  userId: string;
  workoutDate: string;
  status: WorkoutStatus;
  workoutName?: string | null;
  gymName?: string | null;
  gymId?: string | null;
  location?: string | null;
  workoutNotes?: string | null;
  durationSeconds?: number | null;
  workoutPlanId?: string | null;
  skippedPlanExerciseIds?: string[];
  createdAt: string;
  updatedAt: string;
  items: WorkoutItem[];
}

export interface ExerciseStats {
  id: string;
  userId: string;
  exerciseId: string;
  maxWeight: string; // Decimal from backend comes as string
  maxWeightReps: number;
  maxWeightDate: string;
  lastWeight: string; // Decimal from backend comes as string
  lastReps: number;
  lastWorkoutDate: string;
  totalWorkouts: number;
  lastNote?: string | null;
  exercise?: {
    id: string;
    name: string;
    muscleGroups: string[];
  };
}

/** Stable UI key of a workout item or set: `id` changes from temp_* to the server id after sync, `clientId` does not (#223). */
export const clientKey = (row: { id: string; clientId?: string | null }): string => row.clientId ?? row.id;

export interface StatsOverview {
  workoutsLastMonth: number;
  workoutsLastYear: number;
  totalSets: number;
}

export type StatsProgressMetric = "maxSetWeight" | "volume";

export interface ExerciseProgressPoint {
  workoutId: string;
  workoutDate: string;
  maxSetWeight: number;
  repetitionsAtMaxSet: number;
  volume: number;
  value: number;
}

export interface ExerciseProgression {
  exerciseId: string;
  metric: StatsProgressMetric;
  points: ExerciseProgressPoint[];
}

export interface WorkoutPlanItem {
  id: string;
  planId: string;
  exerciseId: string;
  orderInPlan: number;
  /** Up to 2 exercises that may replace this one in a workout (#295); ids of deleted exercises may remain. */
  alternativeExerciseIds?: string[];
  /** Superset (#341): the two exercises of a pair share a group id; null or missing = none. */
  supersetGroup?: string | null;
  exercise: {
    id: string;
    name: string;
    muscleGroups: string[];
  };
}

/** Who a built-in plan is for (#402, ADR 058); null on own plans, read as UNISEX. */
export type PlanAudience = "MALE" | "FEMALE" | "UNISEX";

export interface WorkoutPlan {
  id: string;
  name: string;
  shortName?: string | null;
  creatorUserId: string | null;
  isPublic: boolean;
  isFavorite: boolean;
  /** Version the plan is on (ADR 046); missing in plans cached before versions = 1. */
  currentVersion?: number;
  /** Built-in plans only (ADR 058); missing/null = UNISEX. */
  audience?: PlanAudience | null;
  /** Plan with days (ADR 065): rows sharing programId are the days of one plan; absent/null = a one-day plan. */
  programId?: string | null;
  programName?: string | null;
  dayName?: string | null;
  dayOrder?: number | null;
  /** Extra day (ADR 070): skipped in the rotation, never "Zalecany dziś"; absent = a regular day. */
  dayOptional?: boolean;
  items: WorkoutPlanItem[];
  createdAt: string;
  updatedAt: string;
}

/** A completed workout done on one plan version (GET /api/plans/:id/history). */
export interface PlanVersionWorkout {
  id: string;
  workoutDate: string;
  workoutName: string | null;
  setCount: number;
}

/** Snapshot of one plan version with the workouts done on it (GET /api/plans/:id/history, ADR 046). */
export interface WorkoutPlanVersion {
  version: number;
  name: string;
  shortName: string | null;
  isPublic: boolean;
  exercises: { exerciseId: string; name: string }[];
  createdAt: string;
  isCurrent: boolean;
  workouts: PlanVersionWorkout[];
  /** The version's edit log, oldest first (ADR 069); missing from older servers. */
  edits?: { at: string; exercises: { exerciseId: string; name: string }[] }[];
}

export interface CreateWorkoutDto {
  workoutDate?: string;
  workoutName?: string;
  gymName?: string;
  gymId?: string | null;
  location?: string;
  workoutNotes?: string;
  workoutPlanId?: string;
}

export interface UpdateWorkoutDto {
  workoutDate?: string;
  status?: WorkoutStatus;
  workoutName?: string;
  gymName?: string;
  gymId?: string | null;
  location?: string;
  workoutNotes?: string;
  durationSeconds?: number;
}

export interface AddExerciseToWorkoutDto {
  exerciseId: string;
  orderInWorkout?: number;
  notes?: string;
}

export interface CreateWorkoutSetDto {
  weight: number;
  repetitions: number;
  durationSeconds?: number;
  setNumber?: number;
}

export interface UpdateWorkoutSetDto {
  weight?: number;
  repetitions?: number;
  durationSeconds?: number;
}
