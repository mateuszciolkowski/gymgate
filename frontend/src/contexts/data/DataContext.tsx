import React, { useMemo } from "react";
import type { DataContextType } from "./types";
import { DataContext } from "./context";
import { useAuth } from "../AuthContext";
import { withOwnMeasure } from "@/utils/timedSets";
import { useDataStore } from "./useDataStore";
import { useDataSync } from "./useDataSync";
import { useWorkoutActions } from "./useWorkoutActions";
import { useWorkoutItemActions } from "./useWorkoutItemActions";
import { useExerciseActions } from "./useExerciseActions";
import { usePlanActions } from "./usePlanActions";
import { readOnlyActions, VIEW_REFUSED, viewedUserId } from "@/utils/viewAs";
import { showToast } from "@/utils/toast";

/** Looking at a person (ADR 110) changes nothing, not even on the screen. */
const guard = <T extends object>(actions: T): T => (viewedUserId ? readOnlyActions(actions, () => showToast(VIEW_REFUSED)) : actions);

/**
 * DataProvider - Global store for application data
 * Offline-first approach z prostym cache'em
 */
export function DataProvider({ children }: { children: React.ReactNode }) {
  const store = useDataStore();

  const syncActions = useDataSync(store);
  const workoutActions = useWorkoutActions(store);
  const workoutItemActions = useWorkoutItemActions(store);
  const exerciseActions = useExerciseActions(store);
  const planActions = usePlanActions(store);

  const {
    workouts,
    exercises: catalogue,
    stats,
    statsOverview,
    activeWorkoutId,
    plans,
    isLoading,
    isOnline,
    lastSync,
    failedSyncOperations,
    pendingSyncCount,
    getExerciseProgression,
  } = store;

  // `timed` as this person has it (ADR 128), resolved once for every reader.
  const own = useAuth().user?.timedExercises;
  const exercises = useMemo(() => withOwnMeasure(catalogue, own), [catalogue, own]);

  const value: DataContextType = useMemo(
    () => ({
      workouts,
      exercises,
      catalogue,
      stats,
      statsOverview,
      activeWorkoutId,
      plans,
      isLoading,
      isOnline,
      lastSync,
      failedSyncOperations,
      pendingSyncCount,
      getExerciseProgression,
      ...guard(workoutActions),
      ...guard(workoutItemActions),
      ...guard(exerciseActions),
      ...guard(planActions),
      ...syncActions,
    }),
    [
      workouts,
      exercises,
      catalogue,
      stats,
      statsOverview,
      activeWorkoutId,
      plans,
      isLoading,
      isOnline,
      lastSync,
      failedSyncOperations,
      pendingSyncCount,
      getExerciseProgression,
      workoutActions,
      workoutItemActions,
      exerciseActions,
      planActions,
      syncActions,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
