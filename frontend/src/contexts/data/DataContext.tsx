import React, { useEffect, useMemo } from "react";
import type { DataContextType } from "./types";
import { DataContext } from "./context";
import { useDataStore } from "./useDataStore";
import { useDataSync } from "./useDataSync";
import { useWorkoutActions } from "./useWorkoutActions";
import { useWorkoutItemActions } from "./useWorkoutItemActions";
import { useExerciseActions } from "./useExerciseActions";
import { usePlanActions } from "./usePlanActions";
import { favoriteVideoUrls } from "@/utils/videoCache";
import { syncFavoriteVideos } from "@/utils/videoCacheSync";
import { resolveUploadUrl } from "@/utils/uploadUrl";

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

  // Keep favourite-plan exercise videos cached for offline playback (best-effort; tap-to-stream never fills this cache).
  const favoriteVideos = useMemo(
    () => favoriteVideoUrls(store.plans, store.exercises).map(resolveUploadUrl).join("\n"),
    [store.plans, store.exercises],
  );
  useEffect(() => {
    void syncFavoriteVideos(favoriteVideos ? favoriteVideos.split("\n") : []).catch(() => undefined);
  }, [favoriteVideos]);

  const {
    workouts,
    exercises,
    stats,
    statsOverview,
    activeWorkoutId,
    plans,
    isLoading,
    isOnline,
    lastSync,
    failedSyncOperations,
    getExerciseProgression,
  } = store;

  const value: DataContextType = useMemo(
    () => ({
      workouts,
      exercises,
      stats,
      statsOverview,
      activeWorkoutId,
      plans,
      isLoading,
      isOnline,
      lastSync,
      failedSyncOperations,
      getExerciseProgression,
      ...workoutActions,
      ...workoutItemActions,
      ...exerciseActions,
      ...planActions,
      ...syncActions,
    }),
    [
      workouts,
      exercises,
      stats,
      statsOverview,
      activeWorkoutId,
      plans,
      isLoading,
      isOnline,
      lastSync,
      failedSyncOperations,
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
