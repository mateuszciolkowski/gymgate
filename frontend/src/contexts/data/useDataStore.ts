import { useState, useCallback, useRef } from "react";
import { localStore } from "@/utils/localStore";
import type { SyncOperation } from "@/utils/localStore";
import { keepUnchanged } from "@/utils/keepUnchanged";
import { asStored, refreshedWorkouts } from "@/utils/workoutsRefresh";
import { syncManager, hasPendingWorkoutMutationsNow, keepLocalWorkouts, keepsLocalActive } from "@/utils/syncManager";
import { authFetch } from "@/utils/auth";
import { refreshGymsIfStale } from "@/utils/gyms";
import { refreshGymMachines } from "@/utils/gymMachines";
import { API_BASE } from "@/config/api";
import { useAuth } from "../AuthContext";
import type {
  Workout,
  ExerciseStats,
  ExerciseProgression,
  StatsOverview,
  StatsProgressMetric,
  WorkoutPlan,
} from "@/types";
import type { Exercise } from "@/types";

export type DataStore = ReturnType<typeof useDataStore>;

/**
 * Internal core of DataProvider: state, refs, and shared helpers
 * (temp ID mapping, sync queue, stats cache, fetching from the server).
 */
export function useDataStore() {
  const { user } = useAuth();

  // State
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [stats, setStats] = useState<ExerciseStats[]>([]);
  const [statsOverview, setStatsOverview] = useState<StatsOverview | null>(null);
  const [activeWorkoutId, setActiveWorkoutId] = useState<string | null>(null);
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [lastSync, setLastSync] = useState(0);
  const [failedSyncOperations, setFailedSyncOperations] = useState<SyncOperation[]>([]);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  const initialLoadDone = useRef(false);
  const progressionCacheRef = useRef<Map<string, ExerciseProgression>>(new Map());

  // Refs mirroring state - so callbacks do not depend on state
  const exercisesRef = useRef<Exercise[]>([]);
  exercisesRef.current = exercises;

  const workoutsRef = useRef<Workout[]>([]);
  workoutsRef.current = workouts;

  const statsRef = useRef<ExerciseStats[]>([]);
  statsRef.current = stats;

  const plansRef = useRef<WorkoutPlan[]>([]);
  plansRef.current = plans;

  // Maps temporary IDs to real ones - does not trigger re-renders
  const idMappingRef = useRef<Map<string, string>>(new Map());

  // Dedup parallel/duplicate calls to createWorkout (e.g. triple-tapping the
  // "Start" button on a slow connection). While one creation is in flight,
  // subsequent calls return the same promise instead of creating a new workout.
  const createWorkoutInFlightRef = useRef<Promise<Workout> | null>(null);

  // Get the real ID (or the temporary one if no mapping exists)
  const getRealId = useCallback(
    (tempId: string): string => idMappingRef.current.get(tempId) || tempId,
    [],
  );

  const isOfflineError = useCallback(
    (error: unknown): boolean => !navigator.onLine || error instanceof TypeError,
    [],
  );

  // Compute the new state synchronously from the ref, NOT inside the setState
  // updater - React does not guarantee the updater runs synchronously, so a
  // value captured inside it could still be null and the optimistic change
  // would miss IndexedDB (losing sets/exercises). The ref is updated
  // immediately so a subsequent call in the same tick already sees the
  // changed object.
  const applyWorkoutUpdate = useCallback(
    (workoutId: string, update: (workout: Workout) => Workout): Workout | null => {
      // The open screen may still hold the temp id of a workout the server has just numbered.
      const isThis = (w: Workout) => w.id === workoutId || w.id === getRealId(workoutId);
      const current = workoutsRef.current.find(isThis);
      if (!current) return null;
      const updated = update(current);
      workoutsRef.current = workoutsRef.current.map((w) => (isThis(w) ? updated : w));
      setWorkouts((prev) => prev.map((w) => (isThis(w) ? updated : w)));
      return updated;
    },
    [getRealId],
  );

  const applyExerciseUpdate = useCallback(
    (exerciseId: string, update: (exercise: Exercise) => Exercise): Exercise | null => {
      const current = exercisesRef.current.find((e) => e.id === exerciseId);
      if (!current) return null;
      const updated = update(current);
      exercisesRef.current = exercisesRef.current.map((e) =>
        e.id === exerciseId ? updated : e,
      );
      setExercises((prev) => prev.map((e) => (e.id === exerciseId ? updated : e)));
      // Workouts keep a copy of each exercise; the body maps read it, so main/secondary groups changed here (offline
      // too) must reach those copies, in memory and on the device.
      const touched: Workout[] = [];
      const patch = (w: Workout): Workout => {
        if (!w.items.some((i) => i.exerciseId === updated.id && i.exercise)) return w;
        const next = { ...w, items: w.items.map((i) => (i.exerciseId === updated.id && i.exercise ? { ...i, exercise: { ...i.exercise, ...updated } } : i)) };
        touched.push(next);
        return next;
      };
      workoutsRef.current = workoutsRef.current.map(patch);
      setWorkouts((prev) => prev.map((w) => touched.find((t) => t.id === w.id) ?? w));
      for (const w of touched) void localStore.put("workouts", w);
      return updated;
    },
    [],
  );

  // Re-reads the size of the offline queue; call after every change to it.
  const refreshPendingSyncCount = useCallback(async () => {
    try {
      setPendingSyncCount((await localStore.getPendingSyncOperations()).length);
    } catch {
      // IndexedDB unavailable: keep the last known count.
    }
  }, []);

  const queueSyncOperation = useCallback(
    async (operation: {
      type: "create" | "update" | "delete";
      entity: "workout" | "exercise" | "set" | "workoutItem";
      workoutId?: string;
      endpoint: string;
      method: string;
      data?: unknown;
    }) => {
      await syncManager.queueOperation(operation);
      void refreshPendingSyncCount();
    },
    [refreshPendingSyncCount],
  );

  /** A change of a workout: on the device and in the queue first, then sent; null = it waits in the queue (ADR 124). */
  const sendChange = useCallback(
    async (...args: Parameters<typeof syncManager.sendChange>) => {
      try {
        return await syncManager.sendChange(...args);
      } finally {
        void refreshPendingSyncCount();
      }
    },
    [refreshPendingSyncCount],
  );

  /** Several operations at once, sent in order in one pass (a plan's exercises at the start of a workout, ADR 076). */
  const queueSyncOperations = useCallback(
    async (...args: Parameters<typeof syncManager.queueOperations>) => {
      await syncManager.queueOperations(...args);
      void refreshPendingSyncCount();
    },
    [refreshPendingSyncCount],
  );

  const removePendingOperationsReferencingIds = useCallback(
    async (ids: string[]) => {
      const nonEmptyIds = ids.filter(Boolean);
      if (nonEmptyIds.length === 0) return;

      const operations = await localStore.getPendingSyncOperations();
      const operationsToRemove = operations.filter((operation) => {
        if (
          operation.workoutId &&
          nonEmptyIds.includes(operation.workoutId)
        ) {
          return true;
        }

        if (nonEmptyIds.some((id) => operation.endpoint.includes(id))) return true;

        if (!operation.data) return false;

        try {
          const serialized = JSON.stringify(operation.data);
          return nonEmptyIds.some((id) => serialized.includes(id));
        } catch {
          return false;
        }
      });

      if (operationsToRemove.length === 0) return;

      await Promise.all(
        operationsToRemove.map((operation) => localStore.removePendingSync(operation.id)),
      );
      void refreshPendingSyncCount();
    },
    [refreshPendingSyncCount],
  );

  const removePendingOperationsReferencingTempId = useCallback(
    async (tempId: string) => {
      if (!tempId.startsWith("temp_")) return;

      await removePendingOperationsReferencingIds([tempId]);
    },
    [removePendingOperationsReferencingIds],
  );

  const purgeLocalWorkout = useCallback(
    async (workoutId: string) => {
      const realWorkoutId = getRealId(workoutId);
      const workout = workoutsRef.current.find(
        (entry) => entry.id === workoutId || entry.id === realWorkoutId,
      );

      const idsToCleanup = new Set<string>([workoutId, realWorkoutId]);
      if (workout) {
        idsToCleanup.add(workout.id);
        idsToCleanup.add(getRealId(workout.id));
        workout.items.forEach((item) => {
          idsToCleanup.add(item.id);
          idsToCleanup.add(getRealId(item.id));
          item.sets.forEach((set) => {
            idsToCleanup.add(set.id);
            idsToCleanup.add(getRealId(set.id));
          });
        });
      }

      const cleanupIds = Array.from(idsToCleanup).filter(Boolean);
      await removePendingOperationsReferencingIds(cleanupIds);

      setWorkouts((prev) =>
        prev.filter((entry) => !idsToCleanup.has(entry.id)),
      );
      const deleteResults = await Promise.allSettled(
        cleanupIds.map((id) => localStore.delete("workouts", id)),
      );
      deleteResults.forEach((result, index) => {
        if (result.status === "rejected") {
          console.error(
            `[DataProvider] Failed to delete local workout cache for id ${cleanupIds[index]}:`,
            result.reason,
          );
        }
      });

      setFailedSyncOperations((prev) =>
        prev.filter(
          (operation) =>
            !(
              (operation.workoutId &&
                idsToCleanup.has(operation.workoutId)) ||
              cleanupIds.some((id) => operation.endpoint.includes(id))
            ),
        ),
      );

      setActiveWorkoutId((current) => {
        if (current && idsToCleanup.has(current)) {
          return null;
        }
        return current;
      });

      const persistedActiveWorkoutId = await localStore.getActiveWorkoutId();
      if (
        persistedActiveWorkoutId &&
        idsToCleanup.has(persistedActiveWorkoutId)
      ) {
        await localStore.setActiveWorkoutId(null);
      }

      for (const [tempId, mappedId] of idMappingRef.current.entries()) {
        if (idsToCleanup.has(tempId) || idsToCleanup.has(mappedId)) {
          idMappingRef.current.delete(tempId);
        }
      }
    },
    [getRealId, removePendingOperationsReferencingIds],
  );

  // Refresh a single workout from the server
  const refreshWorkout = useCallback(
    async (id: string) => {
      try {
        // Same epoch guard as in fetchAllFromServer/fetchFreshData: snapshot
        // the local workout-write counter before the request.
        const workoutEpochBefore = localStore.getWorkoutWriteEpoch();
        const response = await authFetch(`${API_BASE}/api/workouts/${id}`);
        if (response.status === 404) {
          await purgeLocalWorkout(id);
          return;
        }
        if (response.ok) {
          const result = await response.json();
          // Jeśli w trakcie requestu użytkownik zmienił coś lokalnie albo
          // w kolejce czeka niezsynchronizowana zmiana tego treningu, dane
          // z serwera są starsze — nadpisanie skasowałoby serie/ćwiczenia
          // czekające na wysłanie.
          // The same goes for a change the server refused: only this device has it.
          const refused = (await localStore.getWorkoutsWithFailedChanges()).some((w) => w.id === id);
          if (refused || (await hasPendingWorkoutMutationsNow(id)) || localStore.workoutsChangedSince(workoutEpochBefore)) {
            return;
          }
          setWorkouts((prev) => prev.map((w) => (w.id === id ? result.data : w)));
          await localStore.put("workouts", result.data);
        }
      } catch (error) {
        console.error("[DataProvider] Failed to refresh workout:", error);
      }
    },
    [purgeLocalWorkout],
  );

  const invalidateProgressionCache = useCallback(
    async (exerciseId?: string) => {
      const keysToDelete = Array.from(progressionCacheRef.current.keys()).filter(
        (key) => !exerciseId || key.startsWith(`${exerciseId}:`),
      );
      keysToDelete.forEach((key) => progressionCacheRef.current.delete(key));

      try {
        const metadataEntries = await localStore.getAll<{ key?: string }>("metadata");
        const metadataPrefix = "statsProgression:";
        const targetPrefix = exerciseId
          ? `${metadataPrefix}${exerciseId}:`
          : metadataPrefix;
        const keys = metadataEntries
          .map((entry) => entry?.key)
          .filter(
            (key): key is string => !!key && key.startsWith(targetPrefix),
          );

        if (keys.length > 0) {
          await Promise.all(keys.map((key) => localStore.delete("metadata", key)));
        }
      } catch (error) {
        console.error("[DataProvider] Failed to invalidate progression cache:", error);
      }
    },
    [],
  );

  const refreshStatsData = useCallback(async () => {
    if (!navigator.onLine) return;

    try {
      const [statsRes, overviewRes] = await Promise.all([
        authFetch(`${API_BASE}/api/workouts/stats/all`),
        authFetch(`${API_BASE}/api/workouts/stats/overview`),
      ]);

      if (statsRes.ok) {
        const data = await statsRes.json();
        const statsPayload = data.data || [];
        setStats(statsPayload);
        await localStore.replaceAll("stats", statsPayload);
      }

      if (overviewRes.ok) {
        const data = await overviewRes.json();
        const overviewPayload = data.data || null;
        setStatsOverview(overviewPayload);
        await localStore.setMetadata("statsOverview", overviewPayload);
      }
    } catch (error) {
      console.error("[DataProvider] Failed to refresh stats:", error);
    }
  }, []);

  const getExerciseProgression = useCallback(
    async (
      exerciseId: string,
      metric: StatsProgressMetric = "maxSetWeight",
    ): Promise<ExerciseProgression> => {
      const cacheKey = `${exerciseId}:${metric}`;
      const cached = progressionCacheRef.current.get(cacheKey);
      if (cached) return cached;

      const metadataKey = `statsProgression:${cacheKey}`;
      if (!navigator.onLine) {
        const localCached = await localStore.getMetadata<ExerciseProgression | null>(
          metadataKey,
        );
        if (localCached) {
          progressionCacheRef.current.set(cacheKey, localCached);
          return localCached;
        }
      }

      const response = await authFetch(
        `${API_BASE}/api/workouts/stats/progression/${exerciseId}?metric=${metric}`,
      );
      if (!response.ok) throw new Error("Nie udało się wczytać postępów");

      const payload = await response.json();
      const progression: ExerciseProgression = payload.data;
      progressionCacheRef.current.set(cacheKey, progression);
      await localStore.setMetadata(metadataKey, progression);
      return progression;
    },
    [],
  );

  // Fetch all data from the server
  const fetchAllFromServer = useCallback(async () => {
    if (!isOnline) return;
    void refreshGymsIfStale();
    // Small and per user, and the other client may change them: every full fetch (#304).
    void refreshGymMachines();

    const hasPendingWorkoutMutations = await hasPendingWorkoutMutationsNow();
    // Snapshot lokalnych zmian treningów sprzed wysłania GET-ów — po ich
    // powrocie sprawdzamy ponownie, żeby wolna odpowiedź serwera nie cofnęła
    // zmiany zrobionej w międzyczasie (np. zakończenia treningu offline).
    const workoutEpochBefore = localStore.getWorkoutWriteEpoch();
    const planEpochBefore = localStore.getPlanWriteEpoch();

    try {
      const [data, exercisesRes, activeRes, statsRes, overviewRes, plansMineRes, plansBuiltinRes, plansCommunityRes] =
        await Promise.all([
          !hasPendingWorkoutMutations
            ? refreshedWorkouts<Workout>()
            : Promise.resolve(null),
          authFetch(`${API_BASE}/api/exercises`).catch(() => null),
          !hasPendingWorkoutMutations
            ? authFetch(`${API_BASE}/api/workouts/active`).catch(() => null)
            : Promise.resolve(null),
          authFetch(`${API_BASE}/api/workouts/stats/all`).catch(() => null),
          authFetch(`${API_BASE}/api/workouts/stats/overview`).catch(() => null),
          authFetch(`${API_BASE}/api/plans?tab=mine`).catch(() => null),
          authFetch(`${API_BASE}/api/plans?tab=builtin`).catch(() => null),
          authFetch(`${API_BASE}/api/plans?tab=community`).catch(() => null),
        ]);

      const persistenceJobs: Array<Promise<void>> = [];

      // Workouts with a change the server refused are newer on this device - a
      // refresh must keep them (and what they say about the active one).
      const localOnlyWorkouts = await localStore.getWorkoutsWithFailedChanges<Workout>();
      const activeData = activeRes?.ok ? await activeRes.json() : null;
      const localActiveId = localOnlyWorkouts.length > 0 ? await localStore.getActiveWorkoutId() : null;
      const hasPending = await hasPendingWorkoutMutationsNow();
      // Last, with no await before the state is set: a set added while the answers were being read must not be lost.
      const workoutDataIsStale = hasPending || localStore.workoutsChangedSince(workoutEpochBefore);

      if (data && !workoutDataIsStale) {
        const newWorkouts = keepLocalWorkouts<Workout>(localOnlyWorkouts, data);
        setWorkouts((before) => keepUnchanged(before, newWorkouts));
        persistenceJobs.push(
          (async () => {
            await localStore.replaceWorkouts(newWorkouts, asStored);
          })(),
        );
      }

      if (activeData && !workoutDataIsStale) {
        const id = activeData.data?.activeWorkoutId || null;
        if (!keepsLocalActive(localOnlyWorkouts, id, localActiveId)) {
          setActiveWorkoutId(id);
          persistenceJobs.push(localStore.setActiveWorkoutId(id));
        }
      }

      if (exercisesRes?.ok) {
        const data = await exercisesRes.json();
        const newExercises = data.data || [];
        setExercises(newExercises);
        persistenceJobs.push(
          (async () => {
            await localStore.replaceAll("exercises", newExercises);
          })(),
        );
      }

      if (statsRes?.ok) {
        const data = await statsRes.json();
        const newStats = data.data || [];
        setStats(newStats);
        persistenceJobs.push(
          (async () => {
            await localStore.replaceAll("stats", newStats);
          })(),
        );
      }

      if (overviewRes?.ok) {
        const data = await overviewRes.json();
        const overview = data.data || null;
        setStatsOverview(overview);
        persistenceJobs.push(localStore.setMetadata("statsOverview", overview));
      }

      const plansAll: WorkoutPlan[] = [];
      for (const res of [plansMineRes, plansBuiltinRes, plansCommunityRes]) {
        if (res?.ok) {
          const data = await res.json();
          plansAll.push(...(data.data || []));
        }
      }
      // All three or none: with one missing, its plans would vanish from the screen.
      const allPlansRead = plansMineRes?.ok && plansBuiltinRes?.ok && plansCommunityRes?.ok;
      if (allPlansRead && localStore.getPlanWriteEpoch() === planEpochBefore) {
        const uniquePlans = Array.from(new Map(plansAll.map((p) => [p.id, p])).values());
        setPlans(uniquePlans);
        persistenceJobs.push(
          (async () => {
            await localStore.replaceAll("plans", uniquePlans);
          })(),
        );
      }

      await Promise.all(persistenceJobs);
      const syncTimestamp = Date.now();
      await localStore.setLastSync(syncTimestamp);
      setLastSync(syncTimestamp);
    } catch (error) {
      console.error("[DataProvider] Failed to fetch from server:", error);
    }
  }, [isOnline]);

  return {
    user,
    // state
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
    pendingSyncCount,
    // setters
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
    // refs
    initialLoadDone,
    progressionCacheRef,
    exercisesRef,
    workoutsRef,
    statsRef,
    plansRef,
    idMappingRef,
    createWorkoutInFlightRef,
    // helpers
    getRealId,
    isOfflineError,
    applyWorkoutUpdate,
    applyExerciseUpdate,
    queueSyncOperation,
    queueSyncOperations,
    sendChange,
    removePendingOperationsReferencingIds,
    removePendingOperationsReferencingTempId,
    purgeLocalWorkout,
    refreshWorkout,
    invalidateProgressionCache,
    refreshStatsData,
    getExerciseProgression,
    fetchAllFromServer,
  };
}
