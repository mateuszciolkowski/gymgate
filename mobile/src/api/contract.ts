// Wire contract of backend/src/modules/{sync,auth}/API.md (mobile must not import backend code).
import type { exercises, gymMachines, gyms, workoutItems, workoutSets, workouts } from "../db/schema";
import type { Profile } from "../db/repositories/profile";

/** The calls the sync engine needs. The session provides one that refreshes the access token on 401. */
export interface Transport {
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
}

export type OpStatus = "applied" | "duplicate" | "superseded" | "rejected";

export interface PushResult {
  opId: string;
  status: OpStatus;
  code?: string;
  error?: string;
  /** Server-side record (nested Prisma shape: workout with items and sets, plan with items) or null. */
  current?: unknown;
}

export interface PushResponse {
  success: true;
  data: { serverTime: string; results: PushResult[] };
}

// gymId, gyms and defaultGymId: absent from servers older than ADR 018; weeklyGoals: older than ADR 022; bodyWeights: older than ADR 038; activePlanKey: older than ADR 067; timedExercises: older than ADR 128; hintSettings: older than ADR 149; trainingSettings: older than ADR 173; coachTips: older than ADR 177.
// workoutPlanVersion: older than ADR 046, outsideGoal: older than ADR 125 (the local value then stays).
export type WireWorkout = Omit<typeof workouts.$inferSelect, "gymId" | "workoutPlanVersion" | "startPlan" | "outsideGoal"> & {
  gymId?: string | null;
  workoutPlanVersion?: number | null;
  outsideGoal?: boolean;
};
export type WireGym = typeof gyms.$inferSelect;
export type WireGymMachine = typeof gymMachines.$inferSelect;
// gymMachineId and usualRatio: absent from servers older than #304; the local values then stay.
// supersetGroup: absent from servers older than #341; the local value then stays.
export type WireItem = Omit<typeof workoutItems.$inferSelect, "gymMachineId" | "usualRatio" | "supersetGroup"> &
  Partial<Pick<typeof workoutItems.$inferSelect, "gymMachineId" | "usualRatio" | "supersetGroup">>;
export type WireSet = typeof workoutSets.$inferSelect;
// Absent from older servers (primaryMuscleGroups before ADR 017, muscles, equipment and family before ADR 029, compound before ADR 030, timed before ADR 128); the column default then stays.
type Optional = "primaryMuscleGroups" | "muscles" | "primaryMuscles" | "equipment" | "familyId" | "compound" | "timed";
export type WireExercise = Omit<typeof exercises.$inferSelect, Optional> & Partial<Pick<typeof exercises.$inferSelect, Optional>>;
export interface WirePlan {
  id: string;
  name: string;
  shortName: string | null;
  creatorUserId: string | null;
  isPublic: boolean;
  isFavorite?: boolean;
  /** Absent from servers older than ADR 046 (the local value then stays). */
  currentVersion?: number;
  /** Built-in plans' audience (ADR 058); absent from older servers (the local value then stays). */
  audience?: "MALE" | "FEMALE" | "UNISEX" | null;
  /** Plan with days (ADR 065): rows sharing programId are the days of one plan; absent/null = a one-day plan. */
  programId?: string | null;
  programName?: string | null;
  dayName?: string | null;
  dayOrder?: number | null;
  /** Extra day (ADR 070); absent from older servers (the local value then stays). */
  dayOptional?: boolean;
  /** Outside the weekly goal (ADR 125); absent from older servers (the local value then stays). */
  outsideGoal?: boolean;
  createdAt: string;
  updatedAt: string;
  /** alternativeExerciseIds: absent from servers older than #295 (the column default then stays); supersetGroup: older than #341 (null). */
  items: Array<{ id: string; exerciseId: string; orderInPlan: number; alternativeExerciseIds?: string[]; supersetGroup?: string | null }>;
}
export interface WirePendingNote {
  exerciseId: string;
  note: string;
  updatedAt: string;
}
type ProfileSetting = "defaultGymId" | "weeklyGoals" | "bodyWeights" | "activePlanKey" | "timedExercises" | "hintSettings" | "trainingSettings" | "coachTips";
export type WireProfile = Omit<Profile, ProfileSetting> & Partial<Pick<Profile, ProfileSetting>>;

export type DeleteEntity = "workout" | "workoutItem" | "workoutSet" | "exercise" | "plan" | "pendingNote" | "gym" | "gymMachine";

export interface PullData {
  cursor: string | null;
  hasMore: boolean;
  resyncRequired: boolean;
  snapshotToken?: string | null;
  upserts: {
    workouts: WireWorkout[];
    workoutItems: WireItem[];
    workoutSets: WireSet[];
    exercises: WireExercise[];
    plans: WirePlan[];
    pendingNotes: WirePendingNote[];
    gyms?: WireGym[];
    /** Absent from servers older than #304. */
    gymMachines?: WireGymMachine[];
    profile: WireProfile | null;
  };
  deletes: Array<{ entity: DeleteEntity; id: string }>;
  serverTime: string;
}

export interface SessionUser extends WireProfile {
  updatedAt?: string;
}

export interface AuthData {
  user: SessionUser;
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}
