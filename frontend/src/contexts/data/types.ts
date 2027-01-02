import type { SyncOperation } from "@/utils/localStore";
import type {
  Workout,
  ExerciseStats,
  ExerciseProgression,
  StatsOverview,
  StatsProgressMetric,
  WorkoutPlan,
  WorkoutPlanVersion,
} from "@/types";
import type { Exercise } from "@/types";
import type { ItemMachine } from "./useWorkoutExerciseActions";

export class WorkoutNotFoundError extends Error {
  constructor(message = "Workout not found") {
    super(message);
    this.name = "WorkoutNotFoundError";
  }
}

/** resetLocalCache refused to clear anything; `message` is user-facing (Polish). */
export class CacheResetRefusedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CacheResetRefusedError";
  }
}

export interface DataContextType {
  // Data
  workouts: Workout[];
  exercises: Exercise[];
  /** The same without this person's own choice of time or repetitions: for somebody else's account. */
  catalogue?: Exercise[];
  stats: ExerciseStats[];
  statsOverview: StatsOverview | null;
  activeWorkoutId: string | null;
  plans: WorkoutPlan[];

  // State
  isLoading: boolean;
  isOnline: boolean;
  lastSync: number;
  /** Number of changes waiting in the offline queue (IndexedDB), for the sync status chip. */
  pendingSyncCount: number;

  // Actions - Workouts
  createWorkout: (data: {
    workoutName?: string;
    gymName?: string;
    gymId?: string | null;
    workoutDate?: string;
    workoutPlanId?: string;
  }) => Promise<Workout>;
  updateWorkout: (id: string, data: Record<string, unknown>) => Promise<void>;
  deleteWorkout: (id: string) => Promise<void>;
  getWorkout: (id: string) => Workout | undefined;

  // Actions - Exercises
  createExercise: (data: {
    name: string;
    muscleGroups: string[];
    primaryMuscleGroups?: string[];
    muscles?: string[];
    primaryMuscles?: string[];
    equipment?: string | null;
    compound?: boolean | null;
    description?: string;
  }) => Promise<Exercise>;
  updateExercise: (id: string, data: Record<string, unknown>) => Promise<void>;
  deleteExercise: (id: string) => Promise<void>;
  /** The server id of an exercise created offline once it synced (else the id itself). */
  resolveExerciseId: (id: string) => string;

  // Actions - Workout Items & Sets
  addExerciseToWorkout: (
    workoutId: string,
    exerciseId: string,
    machine?: ItemMachine,
    /** Superset group of the plan pair the exercise belongs to (#341). */
    supersetGroup?: string | null,
    /** Its place in the workout; the end when left out. */
    order?: number,
  ) => Promise<void>;
  /** Several exercises at once, in order, each with its superset group (ADR 076). */
  addExercisesToWorkout: (
    workoutId: string,
    entries: ReadonlyArray<{ exerciseId: string; supersetGroup?: string | null }>,
  ) => Promise<void>;
  removeExerciseFromWorkout: (
    workoutId: string,
    itemId: string,
  ) => Promise<void>;
  updateWorkoutItem: (
    workoutId: string,
    itemId: string,
    data: { notes?: string | null } | ItemMachine | { supersetGroup: string | null },
  ) => Promise<void>;
  /** Sets the superset group of items of one workout, optimistic and queued offline like any item update (#341). */
  setItemsSuperset: (workoutId: string, changes: Array<{ itemId: string; supersetGroup: string | null }>) => Promise<void>;
  /** The machine of an item and "the same ratio as usual" (#304). */
  setItemMachine: (itemId: string, machine: ItemMachine) => Promise<void>;
  addSet: (
    workoutId: string,
    itemId: string,
    data: { weight: number; repetitions: number; durationSeconds?: number; warmUp?: boolean; repsInReserve?: number; setNumber: number },
  ) => Promise<void>;
  updateSet: (
    workoutId: string,
    setId: string,
    data: { weight?: number; repetitions?: number; durationSeconds?: number; warmUp?: boolean; repsInReserve?: number | null },
  ) => Promise<void>;
  deleteSet: (
    workoutId: string,
    itemId: string,
    setId: string,
  ) => Promise<void>;
  completeWorkout: (id: string, durationSeconds?: number) => Promise<void>;
  reopenWorkout: (id: string) => Promise<void>;

  // Actions - Plans
  createPlan: (data: { name: string; shortName?: string | null; exerciseIds: string[]; isPublic: boolean; alternatives?: Record<string, string[]>; supersetGroups?: Record<string, string>; programId?: string | null; programName?: string | null; dayName?: string | null; dayOrder?: number | null; dayOptional?: boolean }) => Promise<WorkoutPlan>;
  updatePlan: (id: string, data: { name?: string; shortName?: string | null; exerciseIds?: string[]; isPublic?: boolean; alternatives?: Record<string, string[]>; supersetGroups?: Record<string, string>; programId?: string | null; programName?: string | null; dayName?: string | null; dayOrder?: number | null; dayOptional?: boolean }, base?: WorkoutPlan) => Promise<void>;
  deletePlan: (id: string) => Promise<void>;
  duplicatePlan: (id: string, name?: string, group?: { programId: string; programName: string }) => Promise<WorkoutPlan>;
  favoritePlan: (id: string) => Promise<void>;
  unfavoritePlan: (id: string) => Promise<void>;
  createPlanVersion: (id: string) => Promise<WorkoutPlan>;
  getPlanHistory: (id: string) => Promise<WorkoutPlanVersion[]>;

  // Actions - Plan integration
  skipPlanExercise: (workoutId: string, exerciseId: string) => Promise<void>;

  // Sync
  syncNow: () => Promise<void>;
  /** Reads everything from the server again; unsent changes stay. */
  refetchAll: () => Promise<void>;
  refreshWorkout: (id: string) => Promise<void>;
  resetLocalCache: () => Promise<void>;
  failedSyncOperations: SyncOperation[];
  dismissSyncFailures: () => void;
  getExerciseProgression: (
    exerciseId: string,
    metric?: StatsProgressMetric,
  ) => Promise<ExerciseProgression>;
}
