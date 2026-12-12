import { useCallback, useMemo } from "react";
import { localStore } from "@/utils/localStore";
import { authFetch, getAuthHeaders } from "@/utils/auth";
import { API_BASE } from "@/config/api";
import type { WorkoutItem } from "@/types";
import { WorkoutNotFoundError } from "./types";
import type { DataStore } from "./useDataStore";

/**
 * Exercise actions of a workout (add, remove, notes) - optimistic UI + IndexedDB
 * updates and an offline sync queue.
 */
export function useWorkoutExerciseActions(store: DataStore) {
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
        clientId: tempItemId,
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
      // The item may already carry its server id (sync swapped it during the undo window, ADR 014).
      const isItem = (id: string) => id === itemId || id === getRealId(itemId);
      const originalWorkout = workoutsRef.current.find((workout) => workout.id === workoutId);
      const removedItem = originalWorkout?.items.find((item) => isItem(item.id));
      const shouldRefreshStats = originalWorkout?.status === "COMPLETED";
      // Save the original item for rollback (from the ref, synchronously)
      const originalItem: WorkoutItem | null =
        originalWorkout?.items.find((i) => isItem(i.id)) ?? null;

      // Optimistic update
      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: w.items.filter((i) => !isItem(i.id)),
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

  return useMemo(
    () => ({ addExerciseToWorkout, removeExerciseFromWorkout, updateWorkoutItem }),
    [addExerciseToWorkout, removeExerciseFromWorkout, updateWorkoutItem],
  );
}
