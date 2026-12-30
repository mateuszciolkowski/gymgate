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
  workoutId: string;
  exerciseId: string;
  orderInWorkout: number;
  notes?: string | null;
  previousNote?: string | null;
  /** Named machine of the set (#304); null or missing = the standard machine of the gym. */
  gymMachineId?: string | null;
  /** "Takie samo przełożenie jak zwykle" (#304): the machine counts as the reference setup. */
  usualRatio?: boolean;
  /** Superset pair id (#341); two neighbouring items with the same value show as A1/A2. */
  supersetGroup?: string | null;
  createdAt: string;
  updatedAt: string;
  exercise: {
    id: string;
    name: string;
    muscleGroups: string[];
    /** Primary groups (ADR 017); missing on rows not refreshed yet. */
    primaryMuscleGroups?: string[];
    /** Detailed muscles (ADR 029) and the stored kind (ADR 030); missing on rows not refreshed yet. */
    muscles?: string[];
    primaryMuscles?: string[];
    compound?: boolean | null;
    /** Measured in time by this person (ADR 128). */
    timed?: boolean;
    equipment?: string | null;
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
  /** Plan version the workout was done on (ADR 046); null = derived from the version dates. */
  workoutPlanVersion?: number | null;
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
  /** Up to 2 exercises to do instead (#295); may hold ids of deleted exercises: resolve with `alternatives`. */
  alternativeExerciseIds?: string[];
  /** Superset pair id (#341); two neighbouring plan exercises with the same value are a pair. */
  supersetGroup?: string | null;
  /** The alternatives that resolve to a known exercise, in order. */
  alternatives?: Array<{ id: string; name: string }>;
  exercise: {
    id: string;
    name: string;
    muscleGroups: string[];
    /** For the main body parts on the plan card (#304); missing on server plan rows. */
    primaryMuscleGroups?: string[];
    muscles?: string[];
    primaryMuscles?: string[];
    /** Stored kind (ADR 030), for the time of a day; missing on server plan rows. */
    compound?: boolean | null;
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
  /** Version the plan is on (ADR 046); missing = 1. */
  currentVersion?: number;
  /** Built-in plans only (ADR 058); missing/null = UNISEX. */
  audience?: PlanAudience | null;
  /** Plan with days (ADR 065): rows sharing programId are the days of one plan; absent/null = a one-day plan. */
  programId?: string | null;
  programName?: string | null;
  dayName?: string | null;
  dayOrder?: number | null;
  /** Extra day (ADR 070): not in the rotation; missing = false. */
  dayOptional?: boolean;
  items: WorkoutPlanItem[];
  createdAt: string;
  updatedAt: string;
}

/** A completed workout done on one plan version (history). */
export interface PlanVersionWorkout {
  id: string;
  workoutDate: string;
  workoutName: string | null;
  setCount: number;
}

/** Snapshot of one plan version (GET /api/plans/:id/history, ADR 046); the app adds the workouts from its own database. */
export interface WorkoutPlanVersion {
  version: number;
  name: string;
  shortName: string | null;
  isPublic: boolean;
  exercises: { exerciseId: string; name: string }[];
  createdAt: string;
  /** Absent from servers older than ADR 046. */
  isCurrent?: boolean;
  /** Edit log of this version, oldest first (ADR 069); absent from older servers. */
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
  setNumber?: number;
}

export interface UpdateWorkoutSetDto {
  weight?: number;
  repetitions?: number;
}
