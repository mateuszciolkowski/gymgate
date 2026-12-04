import { useCallback, useMemo } from "react";
import { localStore } from "@/utils/localStore";
import { authFetch, getAuthHeaders } from "@/utils/auth";
import { API_BASE } from "@/config/api";
import type { WorkoutItem } from "@/types";
import { WorkoutNotFoundError } from "./types";
import type { DataStore } from "./useDataStore";

/**
 * Workout item and set actions - all with optimistic UI + IndexedDB
 * updates and an offline sync queue.
 */
export function useWorkoutItemActions(store: DataStore) {
  const {
    workoutsRef,
    exercisesRef,
    idMappingRef,
    applyWorkoutUpdate,
    getRealId,
    isOfflineError,
    mustQueue,
    queueSyncOperation,
    invalidateProgressionCache,
    refreshStatsData,
    refreshWorkout,
  } = store;

  const addExerciseToWorkout = useCallback(
    async (workoutId: string, exerciseId: string) => {
      const realWorkoutId = getRealId(workoutId);
      const shouldRefreshStats =
        workoutsRef.current.find((workout) => workout.id === workoutId)?.status ===
        "COMPLETED";
      const tempItemId = `temp_item_${Date.now()}`;

      // Read the exercise from the ref (not from state, to avoid creating a dependency)
      const exercise = exercisesRef.current.find((e) => e.id === exerciseId);
      if (!exercise) throw new Error("Nie znaleziono ćwiczenia");

      // Optimistic update - add to the UI immediately, with no sets (the first set is a draftSet in the UI)
      const newItem = {
        id: tempItemId,
        workoutId,
        exerciseId,
        orderInWorkout: 0, // will be computed in the callback
        notes: null,
        previousNote: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        exercise: {
          id: exercise.id,
          name: exercise.name,
          muscleGroups: exercise.muscleGroups,
          description: exercise.description,
          photos: exercise.photos,
        },
        sets: [],
      };

      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: [
          ...w.items,
          { ...newItem, orderInWorkout: w.items.length + 1 } as WorkoutItem,
        ],
      }));
      if (updatedWorkout) {
        await localStore.put("workouts", updatedWorkout);
      }

      const syncPayload = {
        exerciseId,
        clientTempItemId: tempItemId,
      };

      const rollbackOptimisticItem = async () => {
        const rolledBackWorkout = applyWorkoutUpdate(workoutId, (w) => ({
          ...w,
          items: w.items.filter((i) => i.id !== tempItemId),
        }));
        if (rolledBackWorkout) {
          await localStore.put("workouts", rolledBackWorkout);
        }
      };

      if (await mustQueue(realWorkoutId)) {
        await queueSyncOperation({
          type: "create",
          entity: "workoutItem",
          workoutId: realWorkoutId,
          endpoint: `/api/workouts/${realWorkoutId}/exercises`,
          method: "POST",
          data: syncPayload,
        });
        return;
      }

      try {
        const response = await authFetch(
          `${API_BASE}/api/workouts/${realWorkoutId}/exercises`,
          {
            method: "POST",
            headers: getAuthHeaders(),
            body: JSON.stringify({ exerciseId, clientId: tempItemId }),
          },
        );
        if (response.status === 404) {
          // The exercise (or the workout) is gone on the server, e.g. deleted
          // in the other client. Drop the optimistic item and reconcile THIS
          // workout; refreshWorkout purges it only if the workout itself is gone.
          await rollbackOptimisticItem();
          await refreshWorkout(realWorkoutId);
          return;
        }
        if (!response.ok) throw new Error("Błąd dodawania ćwiczenia");
        const result = await response.json();

        if (result.data) {
          idMappingRef.current.set(tempItemId, result.data.id);
          await localStore.addIdMappings({ [tempItemId]: result.data.id });

          const remappedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
            ...w,
            items: w.items.map((item) => {
              if (item.id !== tempItemId) return item;
              return {
                ...item,
                id: result.data.id,
                previousNote: result.data.previousNote ?? null,
              };
            }),
          }));
          if (remappedWorkout) {
            await localStore.put("workouts", remappedWorkout);
          }
        }
        if (shouldRefreshStats) {
          await refreshStatsData();
          await invalidateProgressionCache(exerciseId);
        }
      } catch (error) {
        if (error instanceof WorkoutNotFoundError) {
          throw error;
        }

        if (isOfflineError(error)) {
          await queueSyncOperation({
            type: "create",
            entity: "workoutItem",
            workoutId: realWorkoutId,
            endpoint: `/api/workouts/${realWorkoutId}/exercises`,
            method: "POST",
            data: syncPayload,
          });
          return;
        }

        await rollbackOptimisticItem();
      }
    },
    [
      applyWorkoutUpdate,
      exercisesRef,
      getRealId,
      idMappingRef,
      invalidateProgressionCache,
      isOfflineError,
      mustQueue,
      queueSyncOperation,
      refreshStatsData,
      refreshWorkout,
      workoutsRef,
    ],
  );

  const removeExerciseFromWorkout = useCallback(
    async (workoutId: string, itemId: string) => {
      const realWorkoutId = getRealId(workoutId);
      const originalWorkout = workoutsRef.current.find((workout) => workout.id === workoutId);
      const removedItem = originalWorkout?.items.find((item) => item.id === itemId);
      const shouldRefreshStats = originalWorkout?.status === "COMPLETED";
      // Save the original item for rollback (from the ref, synchronously)
      const originalItem: WorkoutItem | null =
        originalWorkout?.items.find((i) => i.id === itemId) ?? null;

      // Optimistic update
      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: w.items.filter((i) => i.id !== itemId),
      }));
      if (updatedWorkout) {
        await localStore.put("workouts", updatedWorkout);
      }

      // Send to the server in the background - use the real ID if we have a mapping
      const realItemId = getRealId(itemId);

      if (!realItemId.startsWith("temp_")) {
        if (await mustQueue(realWorkoutId)) {
          await queueSyncOperation({
            type: "delete",
            entity: "workoutItem",
            workoutId: realWorkoutId,
            endpoint: "/api/workouts/items/" + realItemId,
            method: "DELETE",
          });
          return;
        }

        try {
          const response = await authFetch(
            API_BASE + "/api/workouts/items/" + realItemId,
            {
              method: "DELETE",
            },
          );
          if (response.status === 404) {
            // The item is already gone on the server (e.g. removed in the other
            // client) — reconcile THIS workout (do not purge the whole one).
            await refreshWorkout(realWorkoutId);
            return;
          }
          if (!response.ok) {
            throw new Error("Błąd usuwania ćwiczenia z treningu");
          }
        } catch (error) {
          if (error instanceof WorkoutNotFoundError) {
            throw error;
          }

          if (isOfflineError(error)) {
            await queueSyncOperation({
              type: "delete",
              entity: "workoutItem",
              workoutId: realWorkoutId,
              endpoint: "/api/workouts/items/" + realItemId,
              method: "DELETE",
            });
            return;
          }

          if (originalItem) {
            const restoredWorkout = applyWorkoutUpdate(workoutId, (w) => ({
              ...w,
              items: [...w.items, originalItem].sort(
                (a, b) => a.orderInWorkout - b.orderInWorkout,
              ),
            }));
            if (restoredWorkout) {
              await localStore.put("workouts", restoredWorkout);
            }
          }
          throw error;
        }
      } else {
        // Keep the pending create (it may already have reached the server with
        // the response lost) and queue the delete behind it, instead of
        // cancelling it and risking a zombie item on the server.
        await queueSyncOperation({
          type: "delete",
          entity: "workoutItem",
          workoutId: realWorkoutId,
          endpoint: "/api/workouts/items/" + realItemId,
          method: "DELETE",
        });
        return;
      }
      if (shouldRefreshStats) {
        await refreshStatsData();
        await invalidateProgressionCache(removedItem?.exerciseId);
      }
    },
    [
      applyWorkoutUpdate,
      getRealId,
      invalidateProgressionCache,
      isOfflineError,
      mustQueue,
      queueSyncOperation,
      refreshStatsData,
      refreshWorkout,
      workoutsRef,
    ],
  );

  const updateWorkoutItem = useCallback(
    async (workoutId: string, itemId: string, data: { notes?: string | null }) => {
      const realWorkoutId = getRealId(workoutId);
      const originalWorkout = workoutsRef.current.find((w) => w.id === workoutId);
      const originalItem = originalWorkout?.items.find((i) => i.id === itemId);

      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: w.items.map((item) => {
          if (item.id !== itemId) return item;
          return {
            ...item,
            notes: data.notes ?? null,
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
      if (updatedWorkout) {
        await localStore.put("workouts", updatedWorkout);
      }

      // A temp item id used to `return` here, silently dropping the note when
      // it was edited before the item reached the server. Queue it instead -
      // SyncManager resolves temp ids from the persisted mapping.
      const realItemId = getRealId(itemId);

      if (realItemId.startsWith("temp_") || (await mustQueue(realWorkoutId))) {
        await queueSyncOperation({
          type: "update",
          entity: "workoutItem",
          workoutId: realWorkoutId,
          endpoint: `/api/workouts/items/${realItemId}`,
          method: "PATCH",
          data,
        });
        return;
      }

      try {
        const response = await authFetch(`${API_BASE}/api/workouts/items/${realItemId}`, {
          method: "PATCH",
          headers: getAuthHeaders(),
          body: JSON.stringify(data),
        });

        if (response.status === 404) {
          // The item no longer exists on the server (e.g. removed in the other
          // client) — reconcile THIS workout (do not purge the whole one).
          await refreshWorkout(realWorkoutId);
          return;
        }

        if (!response.ok) {
          throw new Error("Błąd aktualizacji notatek ćwiczenia");
        }
      } catch (error) {
        if (error instanceof WorkoutNotFoundError) {
          throw error;
        }

        if (isOfflineError(error)) {
          await queueSyncOperation({
            type: "update",
            entity: "workoutItem",
            workoutId: realWorkoutId,
            endpoint: `/api/workouts/items/${realItemId}`,
            method: "PATCH",
            data,
          });
          return;
        }

        if (!originalItem) return;
        const restoredWorkout = applyWorkoutUpdate(workoutId, (w) => ({
          ...w,
          items: w.items.map((item) => (item.id === itemId ? originalItem : item)),
        }));
        if (restoredWorkout) {
          await localStore.put("workouts", restoredWorkout);
        }
      }
    },
    [applyWorkoutUpdate, getRealId, isOfflineError, mustQueue, queueSyncOperation, refreshWorkout, workoutsRef],
  );

  const addSet = useCallback(
    async (
      workoutId: string,
      itemId: string,
      data: { weight: number; repetitions: number; setNumber: number },
    ) => {
      const realWorkoutId = getRealId(workoutId);
      const shouldRefreshStats =
        workoutsRef.current.find((workout) => workout.id === workoutId)?.status ===
        "COMPLETED";
      const exerciseId = workoutsRef.current
        .find((workout) => workout.id === workoutId)
        ?.items.find((item) => item.id === itemId)?.exerciseId;
      // Temporary ID
      const tempSetId = `temp_set_${Date.now()}`;

      // Optimistic update
      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: w.items.map((item) => {
          if (item.id !== itemId) return item;
          return {
            ...item,
            sets: [
              ...item.sets,
              {
                id: tempSetId,
                itemId,
                setNumber: data.setNumber,
                weight: String(data.weight),
                repetitions: data.repetitions,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            ],
          };
        }),
      }));
      if (updatedWorkout) {
        await localStore.put("workouts", updatedWorkout);
      }

      // Send to the server in the background
      // Use the real ID if we have a mapping, otherwise check whether it is a temp ID
      const realItemId = getRealId(itemId);

      const syncPayload = {
        ...data,
        clientTempSetId: tempSetId,
      };

      if (realItemId.startsWith("temp_") || (await mustQueue(realWorkoutId))) {
        await queueSyncOperation({
          type: "create",
          entity: "set",
          workoutId: realWorkoutId,
          endpoint: `/api/workouts/items/${realItemId}/sets`,
          method: "POST",
          data: syncPayload,
        });
        return;
      }

      try {
        const response = await authFetch(
          `${API_BASE}/api/workouts/items/${realItemId}/sets`,
          {
            method: "POST",
            headers: getAuthHeaders(),
            body: JSON.stringify({ ...data, clientId: tempSetId }),
          },
        );
        if (response.status === 404) {
          // The item/set no longer exists on the server — reconcile THIS workout (do not purge the whole one).
          await refreshWorkout(realWorkoutId);
          return;
        }
        if (!response.ok) {
          await queueSyncOperation({
            type: "create",
            entity: "set",
            workoutId: realWorkoutId,
            endpoint: `/api/workouts/items/${realItemId}/sets`,
            method: "POST",
            data: syncPayload,
          });
          return;
        }
        const result = await response.json();
        if (result.data) {
          idMappingRef.current.set(tempSetId, result.data.id);
          await localStore.addIdMappings({ [tempSetId]: result.data.id });
        }
        if (shouldRefreshStats) {
          await refreshStatsData();
          await invalidateProgressionCache(exerciseId);
        }
      } catch (error) {
        if (error instanceof WorkoutNotFoundError) {
          throw error;
        }

        if (isOfflineError(error)) {
          await queueSyncOperation({
            type: "create",
            entity: "set",
            workoutId: realWorkoutId,
            endpoint: `/api/workouts/items/${realItemId}/sets`,
            method: "POST",
            data: syncPayload,
          });
          return;
        }

        const rolledBackWorkout = applyWorkoutUpdate(workoutId, (w) => ({
          ...w,
          items: w.items.map((item) => {
            if (item.id !== itemId) return item;
            return {
              ...item,
              sets: item.sets.filter((s) => s.id !== tempSetId),
            };
          }),
        }));
        if (rolledBackWorkout) {
          await localStore.put("workouts", rolledBackWorkout);
        }
      }
    },
    [
      applyWorkoutUpdate,
      getRealId,
      idMappingRef,
      invalidateProgressionCache,
      isOfflineError,
      mustQueue,
      queueSyncOperation,
      refreshStatsData,
      refreshWorkout,
      workoutsRef,
    ],
  );

  const updateSet = useCallback(
    async (
      workoutId: string,
      setId: string,
      data: { weight?: number; repetitions?: number },
    ) => {
      const realWorkoutId = getRealId(workoutId);
      const shouldRefreshStats =
        workoutsRef.current.find((workout) => workout.id === workoutId)?.status ===
        "COMPLETED";
      const exerciseId = workoutsRef.current
        .find((workout) => workout.id === workoutId)
        ?.items.find((item) => item.sets.some((set) => set.id === setId))?.exerciseId;
      // Find the original for rollback (from the ref, synchronously)
      const foundOriginalSet = workoutsRef.current
        .flatMap((w) => w.items)
        .flatMap((item) => item.sets)
        .find((s) => s.id === setId);
      const originalSet = foundOriginalSet ? { ...foundOriginalSet } : null;

      // Optimistic update
      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: w.items.map((item) => ({
          ...item,
          sets: item.sets.map((s) =>
            s.id === setId
              ? {
                  ...s,
                  weight:
                    data.weight !== undefined
                      ? String(data.weight)
                      : s.weight,
                  repetitions:
                    data.repetitions !== undefined
                      ? data.repetitions
                      : s.repetitions,
                }
              : s,
          ),
        })),
      }));
      if (updatedWorkout) {
        await localStore.put("workouts", updatedWorkout);
      }

      // Send to the server in the background - use the real ID if we have a mapping
      const realSetId = getRealId(setId);

      if (realSetId.startsWith("temp_") || (await mustQueue(realWorkoutId))) {
        await queueSyncOperation({
          type: "update",
          entity: "set",
          workoutId: realWorkoutId,
          endpoint: `/api/workouts/sets/${realSetId}`,
          method: "PATCH",
          data,
        });
        return;
      }

      try {
        const response = await authFetch(`${API_BASE}/api/workouts/sets/${realSetId}`, {
          method: "PATCH",
          headers: getAuthHeaders(),
          body: JSON.stringify(data),
        });
        if (response.status === 404) {
          // The set no longer exists on the server — reconcile THIS workout (do not purge the whole one).
          await refreshWorkout(realWorkoutId);
          return;
        }
        if (!response.ok) {
          await queueSyncOperation({
            type: "update",
            entity: "set",
            workoutId: realWorkoutId,
            endpoint: `/api/workouts/sets/${realSetId}`,
            method: "PATCH",
            data,
          });
          return;
        }
        if (shouldRefreshStats) {
          await refreshStatsData();
          await invalidateProgressionCache(exerciseId);
        }
      } catch (error) {
        if (error instanceof WorkoutNotFoundError) {
          throw error;
        }

        if (isOfflineError(error)) {
          await queueSyncOperation({
            type: "update",
            entity: "set",
            workoutId: realWorkoutId,
            endpoint: `/api/workouts/sets/${realSetId}`,
            method: "PATCH",
            data,
          });
          return;
        }

        if (originalSet) {
          const restoredWorkout = applyWorkoutUpdate(workoutId, (w) => ({
            ...w,
            items: w.items.map((item) => ({
              ...item,
              sets: item.sets.map((s) => (s.id === setId ? originalSet : s)),
            })),
          }));
          if (restoredWorkout) {
            await localStore.put("workouts", restoredWorkout);
          }
        }
      }
    },
    [
      applyWorkoutUpdate,
      getRealId,
      invalidateProgressionCache,
      isOfflineError,
      mustQueue,
      queueSyncOperation,
      refreshStatsData,
      refreshWorkout,
      workoutsRef,
    ],
  );

  const deleteSet = useCallback(
    async (workoutId: string, itemId: string, setId: string) => {
      const realWorkoutId = getRealId(workoutId);
      const shouldRefreshStats =
        workoutsRef.current.find((workout) => workout.id === workoutId)?.status ===
        "COMPLETED";
      const exerciseId = workoutsRef.current
        .find((workout) => workout.id === workoutId)
        ?.items.find((item) => item.id === itemId)?.exerciseId;
      // Find the original for rollback (from the ref, synchronously)
      const foundOriginalSet = workoutsRef.current
        .flatMap((w) => w.items)
        .flatMap((item) => item.sets)
        .find((s) => s.id === setId);
      const originalSet = foundOriginalSet ? { ...foundOriginalSet } : null;

      // Optimistic update
      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: w.items.map((item) => {
          if (item.id !== itemId) return item;
          return {
            ...item,
            sets: item.sets.filter((s) => s.id !== setId),
          };
        }),
      }));
      if (updatedWorkout) {
        await localStore.put("workouts", updatedWorkout);
      }

      // Send to the server in the background - use the real ID if we have a mapping
      const realSetId = getRealId(setId);

      // Temp set: do NOT drop its pending create. With request timeouts the POST
      // may already have reached the server (response lost), so cancelling the
      // create would leave a zombie set. Queue the delete behind it - SyncManager
      // resolves the temp id after the (idempotent, clientId-deduped) create.
      if (realSetId.startsWith("temp_") || (await mustQueue(realWorkoutId))) {
        await queueSyncOperation({
          type: "delete",
          entity: "set",
          workoutId: realWorkoutId,
          endpoint: `/api/workouts/sets/${realSetId}`,
          method: "DELETE",
        });
        return;
      }

      try {
        const response = await authFetch(`${API_BASE}/api/workouts/sets/${realSetId}`, {
          method: "DELETE",
        });
        if (response.status === 404) {
          // The set no longer exists on the server — reconcile THIS workout (do not purge the whole one).
          await refreshWorkout(realWorkoutId);
          return;
        }
        if (!response.ok) {
          await queueSyncOperation({
            type: "delete",
            entity: "set",
            workoutId: realWorkoutId,
            endpoint: `/api/workouts/sets/${realSetId}`,
            method: "DELETE",
          });
          return;
        }
      } catch (error) {
        if (error instanceof WorkoutNotFoundError) {
          throw error;
        }

        if (isOfflineError(error)) {
          await queueSyncOperation({
            type: "delete",
            entity: "set",
            workoutId: realWorkoutId,
            endpoint: `/api/workouts/sets/${realSetId}`,
            method: "DELETE",
          });
          return;
        }

        if (originalSet) {
          const restoredWorkout = applyWorkoutUpdate(workoutId, (w) => ({
            ...w,
            items: w.items.map((item) => {
              if (item.id !== itemId) return item;
              return {
                ...item,
                sets: [...item.sets, originalSet].sort(
                  (a, b) => a.setNumber - b.setNumber,
                ),
              };
            }),
          }));
          if (restoredWorkout) {
            await localStore.put("workouts", restoredWorkout);
          }
        }
      }
      if (shouldRefreshStats) {
        await refreshStatsData();
        await invalidateProgressionCache(exerciseId);
      }
    },
    [
      applyWorkoutUpdate,
      getRealId,
      invalidateProgressionCache,
      isOfflineError,
      mustQueue,
      queueSyncOperation,
      refreshStatsData,
      refreshWorkout,
      workoutsRef,
    ],
  );

  return useMemo(
    () => ({
      addExerciseToWorkout,
      removeExerciseFromWorkout,
      updateWorkoutItem,
      addSet,
      updateSet,
      deleteSet,
    }),
    [
      addExerciseToWorkout,
      removeExerciseFromWorkout,
      updateWorkoutItem,
      addSet,
      updateSet,
      deleteSet,
    ],
  );
}
