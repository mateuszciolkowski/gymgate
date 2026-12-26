import { PLAN_GONE } from "@/utils/planGone";
import { useCallback, useMemo } from "react";
import { saveStartPlan } from "@/utils/workoutPlanSnapshot";
import { localStore } from "@/utils/localStore";
import { authFetch, getAuthHeaders } from "@/utils/auth";
import { serverErrorText } from "@/utils/serverMessages";
import { API_BASE } from "@/config/api";
import type { Workout } from "@/types";
import { sendQueuedGym, type Gym } from "@/utils/gyms";
import { showToast } from "@/utils/toast";
import { WorkoutNotFoundError } from "./types";
import type { DataStore } from "./useDataStore";

/** Workout actions: CRUD, completion, refresh, and skipping plan exercises. */
export function useWorkoutActions(store: DataStore) {
  const {
    user,
    workoutsRef,
    setWorkouts,
    setActiveWorkoutId,
    getRealId,
    isOfflineError,
    mustQueue,
    applyWorkoutUpdate,
    queueSyncOperation,
    purgeLocalWorkout,
    invalidateProgressionCache,
    refreshStatsData,
    refreshWorkout,
    fetchAllFromServer,
    createWorkoutInFlightRef,
    plansRef,
  } = store;

  const createWorkout = useCallback(
    async (input: {
      workoutName?: string;
      gymName?: string;
      gymId?: string | null;
      workoutDate?: string;
      workoutPlanId?: string;
    }) => {
      // If a creation is already in flight, return the same promise (dedup a double submit).
      if (createWorkoutInFlightRef.current) {
        return createWorkoutInFlightRef.current;
      }

      const run = async (): Promise<Workout> => {
        // Every way of starting a workout (form, plan card) gets the default gym unless the caller decided.
        const defaultGym =
          input.gymId === undefined && !input.gymName && user?.defaultGymId
            ? await localStore.get<Gym>("gyms", user.defaultGymId).catch(() => null)
            : null;
        const data = defaultGym ? { ...input, gymId: defaultGym.id, gymName: defaultGym.name } : input;
        // Generated up front and sent as `clientId` on the direct call AND on
        // the queued fallback: if the request reached the server but the
        // response was lost (timeout), the replay is deduplicated instead of
        // creating a second workout.
        const tempWorkoutId = `temp_workout_${Date.now()}`;
        await sendQueuedGym(data.gymId).catch(() => {});
        try {
          const response = await authFetch(`${API_BASE}/api/workouts`, {
            method: "POST",
            headers: getAuthHeaders(),
            body: JSON.stringify({ ...data, clientId: tempWorkoutId }),
          });

          if (!response.ok) {
            if (response.status === 404) {
              // Plan ID may be stale — refresh plans and surface a clear message
              fetchAllFromServer().catch(() => {});
              throw new Error(PLAN_GONE);
            }
            throw new Error("Nie udało się utworzyć treningu");
          }

          const result = await response.json();
          const newWorkout = result.data;
          saveStartPlan(newWorkout, plansRef.current);

          // The ref too: the plan's exercises are added before the next render (ADR 076).
          workoutsRef.current = [newWorkout, ...workoutsRef.current];
          setWorkouts((prev) => [newWorkout, ...prev]);
          setActiveWorkoutId(newWorkout.id);
          await localStore.put("workouts", newWorkout);
          await localStore.setActiveWorkoutId(newWorkout.id);

          return newWorkout;
        } catch (error) {
          if (!isOfflineError(error)) throw error;

          const nowIso = new Date().toISOString();
          const tempWorkout: Workout = {
            id: tempWorkoutId,
            userId: user?.id || "offline-user",
            workoutDate: data.workoutDate || nowIso,
            status: "DRAFT",
            workoutName: data.workoutName || null,
            gymName: data.gymName || null,
            gymId: data.gymId ?? null,
            location: null,
            workoutNotes: null,
            workoutPlanId: data.workoutPlanId ?? null,
            skippedPlanExerciseIds: [],
            items: [],
            createdAt: nowIso,
            updatedAt: nowIso,
          };

          saveStartPlan(tempWorkout, plansRef.current);
          // The ref too: the plan's exercises are added before the next render (ADR 076).
          workoutsRef.current = [tempWorkout, ...workoutsRef.current];
          setWorkouts((prev) => [tempWorkout, ...prev]);
          setActiveWorkoutId(tempWorkoutId);
          await localStore.put("workouts", tempWorkout);
          await localStore.setActiveWorkoutId(tempWorkoutId);

          await queueSyncOperation({
            type: "create",
            entity: "workout",
            endpoint: "/api/workouts",
            method: "POST",
            data: {
              ...data,
              startedAt: nowIso, // the timer keeps counting from here after the sync
              clientTempId: tempWorkoutId,
            },
          });

          return tempWorkout;
        }
      };

      const promise = run();
      createWorkoutInFlightRef.current = promise;
      try {
        return await promise;
      } finally {
        createWorkoutInFlightRef.current = null;
      }
    },
    [
      createWorkoutInFlightRef,
      fetchAllFromServer,
      isOfflineError,
      plansRef,
      queueSyncOperation,
      setActiveWorkoutId,
      setWorkouts,
      user?.id,
      user?.defaultGymId,
    ],
  );

  const updateWorkout = useCallback(
    async (id: string, data: Record<string, unknown>) => {
      const realWorkoutId = getRealId(id);
      // The open screen may still hold the temp id of a workout started offline.
      const isThis = (other: string | null) => other === id || other === realWorkoutId;

      try {
        // Temp id, offline, or earlier changes still queued (sets, exercises):
        // go through the queue so the workout is completed AFTER its sets land.
        if (await mustQueue(realWorkoutId)) {
          throw new TypeError("Workout changes must be synced through the queue");
        }
        await sendQueuedGym(data.gymId as string | null | undefined).catch(() => {});

        const response = await authFetch(
          API_BASE + "/api/workouts/" + realWorkoutId,
          {
            method: "PATCH",
            headers: getAuthHeaders(),
            body: JSON.stringify(data),
          },
        );

        if (response.status === 404) {
          await purgeLocalWorkout(realWorkoutId);
          showToast("Tego treningu już nie ma. Zniknął też z tego urządzenia.");
          throw new WorkoutNotFoundError(`Workout ${realWorkoutId} no longer exists`);
        }

        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          throw new Error(serverErrorText(err, "Nie udało się zapisać treningu"));
        }

        const result = await response.json();
        setWorkouts((prev) => prev.map((w) => (isThis(w.id) ? result.data : w)));
        await localStore.put("workouts", result.data);

        if (data.status === "COMPLETED") {
          setActiveWorkoutId((current) => (isThis(current) ? null : current));
          const storedActiveWorkoutId = await localStore.getActiveWorkoutId();
          if (storedActiveWorkoutId === id || storedActiveWorkoutId === realWorkoutId) {
            await localStore.setActiveWorkoutId(null);
          }
        }
      } catch (error) {
        if (!isOfflineError(error)) throw error;

        // Queue BEFORE the optimistic local write: if the order were
        // reversed, an in-flight server refresh could see the server data
        // as current in the window between the write and the queueing,
        // and revert the change (e.g. a completed workout reverting to DRAFT).
        await queueSyncOperation({
          type: "update",
          entity: "workout",
          workoutId: realWorkoutId,
          endpoint: "/api/workouts/" + realWorkoutId,
          method: "PATCH",
          data,
        });

        const update = (w: Workout) => ({ ...w, ...data, updatedAt: new Date().toISOString() }) as Workout;
        const updatedWorkout = applyWorkoutUpdate(id, update) ?? applyWorkoutUpdate(realWorkoutId, update);

        if (updatedWorkout) {
          await localStore.put("workouts", updatedWorkout);
        }

        if (data.status === "COMPLETED") {
          setActiveWorkoutId((current) => (isThis(current) ? null : current));
          await localStore.setActiveWorkoutId(null);
        }
      }
    },
    [applyWorkoutUpdate, getRealId, isOfflineError, mustQueue, purgeLocalWorkout, queueSyncOperation, setActiveWorkoutId, setWorkouts],
  );

  const deleteWorkout = useCallback(
    async (id: string) => {
      const realWorkoutId = getRealId(id);
      let deletedOnServer = false;

      if (!realWorkoutId.startsWith("temp_")) {
        try {
          const response = await authFetch(
            API_BASE + "/api/workouts/" + realWorkoutId,
            {
              method: "DELETE",
            },
          );

          if (response.status === 404) {
            await purgeLocalWorkout(realWorkoutId);
            return;
          }

          if (!response.ok) throw new Error("Nie udało się usunąć treningu");
          deletedOnServer = true;
        } catch (error) {
          if (!isOfflineError(error)) throw error;
          await queueSyncOperation({
            type: "delete",
            entity: "workout",
            workoutId: realWorkoutId,
            endpoint: "/api/workouts/" + realWorkoutId,
            method: "DELETE",
          });
        }
      }

      if (realWorkoutId.startsWith("temp_")) {
        // Keep the pending create (the POST may already have reached the server
        // with the response lost) and queue the delete behind it - cancelling
        // it could leave a zombie workout on the server.
        await queueSyncOperation({
          type: "delete",
          entity: "workout",
          workoutId: realWorkoutId,
          endpoint: "/api/workouts/" + realWorkoutId,
          method: "DELETE",
        });
      }

      setWorkouts((prev) => prev.filter((w) => w.id !== id));
      await localStore.delete("workouts", id);

      setActiveWorkoutId((current) => (current === id ? null : current));
      const storedActiveWorkoutId = await localStore.getActiveWorkoutId();
      if (storedActiveWorkoutId === id || storedActiveWorkoutId === realWorkoutId) {
        await localStore.setActiveWorkoutId(null);
      }

      if (deletedOnServer) {
        await refreshStatsData();
        await invalidateProgressionCache();
      }
    },
    [
      getRealId,
      invalidateProgressionCache,
      isOfflineError,
      purgeLocalWorkout,
      queueSyncOperation,
      refreshStatsData,
      setActiveWorkoutId,
      setWorkouts,
    ],
  );

  // Falls back to the id mapping: once an offline-created workout is synced
  // its temp id is replaced by the server id, but callers (e.g. the open
  // workout screen) may still hold the temp id.
  const getWorkout = useCallback(
    (id: string) =>
      workoutsRef.current.find((w) => w.id === id) ??
      workoutsRef.current.find((w) => w.id === getRealId(id)),
    [getRealId, workoutsRef],
  );

  const completeWorkout = useCallback(
    async (id: string, durationSeconds?: number) => {
      await updateWorkout(id, {
        status: "COMPLETED",
        ...(durationSeconds !== undefined && { durationSeconds }),
      });
      await refreshStatsData();
      await invalidateProgressionCache();
    },
    [invalidateProgressionCache, refreshStatsData, updateWorkout],
  );

  /** "Wróć do treningu" (ADR 089): the finished workout is the one in progress again. */
  const reopenWorkout = useCallback(
    async (id: string) => {
      await updateWorkout(id, { status: "DRAFT" });
      const realWorkoutId = getRealId(id);
      setActiveWorkoutId(realWorkoutId);
      await localStore.setActiveWorkoutId(realWorkoutId);
      await refreshStatsData();
      await invalidateProgressionCache();
    },
    [getRealId, invalidateProgressionCache, refreshStatsData, setActiveWorkoutId, updateWorkout],
  );

  const skipPlanExercise = useCallback(
    async (workoutId: string, exerciseId: string) => {
      const realWorkoutId = getRealId(workoutId);

      const previousWorkout = workoutsRef.current.find((w) => w.id === workoutId) ?? null;
      const alreadySkipped = (previousWorkout?.skippedPlanExerciseIds ?? []).includes(
        exerciseId,
      );

      if (previousWorkout && !alreadySkipped) {
        const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
          ...w,
          skippedPlanExerciseIds: [...(w.skippedPlanExerciseIds ?? []), exerciseId],
        }));
        if (updatedWorkout) {
          await localStore.put("workouts", updatedWorkout);
        }
      }

      // Same queue path as the other workout mutations: offline, on a temp
      // workout or behind earlier queued changes the skip is replayed by the
      // SyncManager (which resolves the temp workout id) instead of being lost.
      const queueSkip = () =>
        queueSyncOperation({
          type: "update",
          entity: "workout",
          workoutId: realWorkoutId,
          endpoint: `/api/workouts/${realWorkoutId}/skip-plan-exercise`,
          method: "POST",
          data: { exerciseId },
        });

      if (await mustQueue(realWorkoutId)) {
        await queueSkip();
        return;
      }

      try {
        const response = await authFetch(
          `${API_BASE}/api/workouts/${realWorkoutId}/skip-plan-exercise`,
          {
            method: "POST",
            headers: getAuthHeaders(),
            body: JSON.stringify({ exerciseId }),
          },
        );
        if (!response.ok) throw new Error("Nie udało się pominąć ćwiczenia");
      } catch (error) {
        if (isOfflineError(error)) {
          await queueSkip();
          return;
        }
        // Cofamy WYŁĄCZNIE to, co dodała ta operacja (jedno exerciseId).
        // Przywrócenie całego snapshotu `previousWorkout` skasowałoby
        // zmiany zrobione w międzyczasie (np. równolegle pominięte inne
        // ćwiczenie albo dodaną serię) — starszy rollback nigdy nie może
        // nadpisać nowszych danych użytkownika.
        if (previousWorkout && !alreadySkipped) {
          const rolledBackWorkout = applyWorkoutUpdate(workoutId, (w) => ({
            ...w,
            skippedPlanExerciseIds: (w.skippedPlanExerciseIds ?? []).filter(
              (skippedId) => skippedId !== exerciseId,
            ),
          }));
          if (rolledBackWorkout) {
            await localStore.put("workouts", rolledBackWorkout);
          }
        }
      }
    },
    [applyWorkoutUpdate, getRealId, isOfflineError, mustQueue, queueSyncOperation, workoutsRef],
  );

  return useMemo(
    () => ({
      createWorkout,
      updateWorkout,
      deleteWorkout,
      getWorkout,
      refreshWorkout,
      completeWorkout,
      reopenWorkout,
      skipPlanExercise,
    }),
    [
      createWorkout,
      updateWorkout,
      deleteWorkout,
      getWorkout,
      refreshWorkout,
      completeWorkout,
      reopenWorkout,
      skipPlanExercise,
    ],
  );
}
