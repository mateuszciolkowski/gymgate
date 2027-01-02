import { useCallback, useEffect, useMemo, useRef } from "react";
import { keepUnchanged } from "@/utils/keepUnchanged";
import { localStore, type SyncOperation } from "@/utils/localStore";
import { syncManager } from "@/utils/syncManager";
import type { Workout, ExerciseStats, StatsOverview, WorkoutPlan } from "@/types";
import type { Exercise } from "@/types";
import type { DataStore } from "./useDataStore";
import { CacheResetRefusedError } from "./types";
import { keepingQueuedFeedback } from "@/features/feedback/feedbackApi";

const OWNER_USER_ID_KEY = "ownerUserId";

/**
 * Synchronization lifecycle: online/offline listeners, initial load from
 * IndexedDB, sync manager subscriptions, and the syncNow/resetLocalCache actions.
 */
export function useDataSync(store: DataStore) {
  const {
    user,
    initialLoadDone,
    progressionCacheRef,
    idMappingRef,
    setWorkouts,
    setExercises,
    setStats,
    setStatsOverview,
    setActiveWorkoutId,
    setPlans,
    setIsLoading,
    setIsOnline,
    setLastSync,
    setFailedSyncOperations,
    refreshPendingSyncCount,
    invalidateProgressionCache,
    purgeLocalWorkout,
    fetchAllFromServer,
  } = store;

  const currentUserIdRef = useRef<string | null>(null);
  // User id for which the local cache was verified to belong to that user.
  const cacheVerifiedForUserRef = useRef<string | null>(null);

  // Listen for online/offline changes
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [setIsOnline]);

  // By id in both effects below: the cached profile is followed by the fresh one from the server, a new object for the
  // same user, and running again would fetch everything again (#473).
  const userId = user?.id;

  // Load local data on startup or when user changes
  useEffect(() => {
    if (!userId) {
      currentUserIdRef.current = null;
      cacheVerifiedForUserRef.current = null;
      initialLoadDone.current = false;
      return;
    }

    const isDifferentUser = currentUserIdRef.current !== userId;
    if (!isDifferentUser && initialLoadDone.current) return;

    currentUserIdRef.current = userId;

    const loadLocalData = async () => {
      setIsLoading(true);

      try {
        // The cache records which account it belongs to. After a 401 the page
        // reloads with the previous user's data and offline queue still in
        // IndexedDB; if someone else logs in, wipe everything before anything
        // is rendered or replayed with the new token. A cache without an owner
        // (written before this check existed) is adopted unless its workouts
        // belong to another user.
        const ownerUserId = await localStore.getMetadata<string>(OWNER_USER_ID_KEY);
        const isForeignCache = ownerUserId
          ? ownerUserId !== userId
          : (await localStore.getAll<Workout>("workouts")).some(
              (workout) => workout.userId && workout.userId !== userId,
            );
        if (isForeignCache) {
          await localStore.clearAll();
          idMappingRef.current.clear();
          progressionCacheRef.current.clear();
        }
        if (ownerUserId !== userId) {
          await localStore.setMetadata(OWNER_USER_ID_KEY, userId);
        }
      } catch (error) {
        // Ownership unknown: do not render or replay possibly foreign local
        // data. Server data for the current token is always safe to show.
        console.error("[DataProvider] Failed to verify cache owner:", error);
        setIsLoading(false);
        void fetchAllFromServer();
        return;
      }

      // Only now may the queue be replayed (see the sync manager effect below).
      let queueSent: Promise<void> | undefined;
      if (currentUserIdRef.current === userId) {
        cacheVerifiedForUserRef.current = userId;
        queueSent = syncManager.start({ sendOnly: true });
      }
      // One fetch at the start (#473), after the queue: data read before it would lack the changes just sent.
      const fetchOnce = async () => {
        await queueSent;
        if (currentUserIdRef.current === userId) await fetchAllFromServer();
      };

      try {
        // Load from IndexedDB
        const [
          localWorkouts,
          localExercises,
          localStats,
          localStatsOverview,
          localActiveId,
          syncTime,
          localPlans,
          localIdMappings,
        ] = await Promise.all([
          localStore.getAll<Workout>("workouts"),
          localStore.getAll<Exercise>("exercises"),
          localStore.getAll<ExerciseStats>("stats"),
          localStore.getMetadata<StatsOverview | null>("statsOverview"),
          localStore.getActiveWorkoutId(),
          localStore.getLastSync(),
          localStore.getAll<WorkoutPlan>("plans"),
          localStore.getIdMappings(),
        ]);

        // Restore temp->real ID mappings (survive a page reload).
        Object.entries(localIdMappings).forEach(([tempId, realId]) => {
          idMappingRef.current.set(tempId, realId);
        });

        setWorkouts(localWorkouts);
        setExercises(localExercises);
        setStats(localStats);
        setStatsOverview(localStatsOverview ?? null);
        setActiveWorkoutId(localActiveId);
        setLastSync(syncTime);
        setPlans(localPlans);

        initialLoadDone.current = true;

        // Nothing was ever fetched to this device: an empty app would say "0 treningów" to someone who has them (#504).
        if (!syncTime && localWorkouts.length === 0 && navigator.onLine) {
          await fetchOnce();
          if (currentUserIdRef.current === userId) setIsLoading(false);
          return;
        }

        // Local data is enough to render. Refresh from the server in the
        // background so a weak connection never keeps the app on a spinner.
        setIsLoading(false);
        void fetchOnce();
      } catch (error) {
        console.error("[DataProvider] Failed to load data:", error);
        setIsLoading(false);
        void fetchOnce();
      }
    };

    loadLocalData();
  }, [
    userId,
    fetchAllFromServer,
    idMappingRef,
    initialLoadDone,
    progressionCacheRef,
    setActiveWorkoutId,
    setExercises,
    setIsLoading,
    setLastSync,
    setPlans,
    setStats,
    setStatsOverview,
    setWorkouts,
  ]);

  // Start the sync manager
  useEffect(() => {
    if (!userId) return;

    // Listen for sync completion
    void refreshPendingSyncCount();
    const unsubscribe = syncManager.onSync(async () => {
      void refreshPendingSyncCount();
      if (!initialLoadDone.current) return;

      try {
        // A local optimistic write that lands while we read IndexedDB would be
        // overwritten by the (older) snapshot - detect it and skip workouts.
        const epochBefore = localStore.getWorkoutWriteEpoch();
        const planEpochBefore = localStore.getPlanWriteEpoch();
        const [
          serverWorkouts,
          serverExercises,
          serverStats,
          serverStatsOverview,
          serverActiveId,
          syncTime,
          serverPlans,
          storedIdMappings,
        ] = await Promise.all([
          localStore.getAll<Workout>("workouts"),
          localStore.getAll<Exercise>("exercises"),
          localStore.getAll<ExerciseStats>("stats"),
          localStore.getMetadata<StatsOverview | null>("statsOverview"),
          localStore.getActiveWorkoutId(),
          localStore.getLastSync(),
          localStore.getAll<WorkoutPlan>("plans"),
          localStore.getIdMappings(),
        ]);

        Object.entries(storedIdMappings).forEach(([tempId, realId]) => {
          idMappingRef.current.set(tempId, realId);
        });

        if (localStore.getWorkoutWriteEpoch() === epochBefore) {
          setWorkouts((before) => keepUnchanged(before, serverWorkouts));
          setActiveWorkoutId(serverActiveId);
        }
        setExercises((before) => keepUnchanged(before, serverExercises));
        setStats((before) => keepUnchanged(before, serverStats, (s) => s.exerciseId));
        setStatsOverview(serverStatsOverview ?? null);
        setLastSync(syncTime);
        if (localStore.getPlanWriteEpoch() === planEpochBefore) setPlans((before) => keepUnchanged(before, serverPlans));

        invalidateProgressionCache();
      } catch (error) {
        console.error("[DataProvider] Failed to reload data after sync:", error);
      }
    });

    const unsubscribeFailure = syncManager.onSyncFailure(
      (failedOps: SyncOperation[]) => {
        setFailedSyncOperations(failedOps);
      },
    );

    const unsubscribeWorkoutNotFound = syncManager.onWorkoutNotFound(
      async (workoutId: string) => {
        console.warn(
          `[DataProvider] Workout ${workoutId} not found on server, purging local state…`,
        );
        await purgeLocalWorkout(workoutId);
      },
    );

    // Before the cache owner check passes, starting would replay a previous
    // user's queue with this user's token; the initial load starts the sync
    // then. This covers re-runs of the effect after that (its cleanup stops).
    if (cacheVerifiedForUserRef.current === userId) {
      syncManager.start();
    }

    return () => {
      unsubscribe();
      unsubscribeFailure();
      unsubscribeWorkoutNotFound();
      syncManager.stop();
    };
  }, [
    userId,
    idMappingRef,
    initialLoadDone,
    invalidateProgressionCache,
    purgeLocalWorkout,
    refreshPendingSyncCount,
    setActiveWorkoutId,
    setExercises,
    setFailedSyncOperations,
    setPlans,
    setStats,
    setStatsOverview,
    setWorkouts,
  ]);

  // Always triggered by the user (the "Retry" button in the banner), so we
  // also retry operations marked as permanently failed.
  const syncNow = useCallback(async () => {
    await syncManager.syncNow({ retryFailed: true });
  }, []);

  // Throws CacheResetRefusedError when the reset would lose data; nothing is
  // cleared in that case.
  const resetLocalCache = useCallback(async () => {
    // Offline the refetch cannot run, so clearing would only destroy data.
    if (!navigator.onLine) {
      throw new CacheResetRefusedError(
        "Brak internetu. Dane na urządzeniu zostały bez zmian.",
      );
    }

    // Unsynced changes exist only on this device: send them first and reset
    // only when the queue is really empty.
    const countPending = async () =>
      (await localStore.getPendingSyncOperations()).length;
    if ((await countPending()) > 0) {
      await syncManager.syncNow({ retryFailed: true });
    }
    const pending = await countPending();
    if (pending > 0) {
      throw new CacheResetRefusedError(
        `Nie udało się wysłać wszystkich zmian na serwer (oczekujące: ${pending}). Pamięć podręczna nie została wyczyszczona, żeby ich nie utracić. Spróbuj ponownie za chwilę.`,
      );
    }

    await keepingQueuedFeedback(() => localStore.clearAll());
    if (user) {
      await localStore.setMetadata(OWNER_USER_ID_KEY, user.id);
    }

    idMappingRef.current.clear();
    progressionCacheRef.current.clear();
    setFailedSyncOperations([]);
    setWorkouts([]);
    setExercises([]);
    setStats([]);
    setStatsOverview(null);
    setActiveWorkoutId(null);
    setPlans([]);
    setLastSync(0);

    await fetchAllFromServer();
  }, [
    user,
    setPlans,
    fetchAllFromServer,
    idMappingRef,
    progressionCacheRef,
    setActiveWorkoutId,
    setExercises,
    setFailedSyncOperations,
    setLastSync,
    setStats,
    setStatsOverview,
    setWorkouts,
  ]);

  // Chowa tylko baner. Operacje ZOSTAJĄ w kolejce w IndexedDB (przeżyją
  // restart aplikacji i mogą zostać ponowione), żeby dane treningu nie zginęły.
  const dismissSyncFailures = useCallback(() => {
    setFailedSyncOperations([]);
  }, [setFailedSyncOperations]);

  return useMemo(
    () => ({ syncNow, refetchAll: fetchAllFromServer, resetLocalCache, dismissSyncFailures }),
    [syncNow, fetchAllFromServer, resetLocalCache, dismissSyncFailures],
  );
}
