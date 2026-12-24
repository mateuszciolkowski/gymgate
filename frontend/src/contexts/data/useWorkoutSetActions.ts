import { useCallback, useMemo } from "react";
import { localStore } from "@/utils/localStore";
import { authFetch, getAuthHeaders } from "@/utils/auth";
import { API_BASE } from "@/config/api";
import { WorkoutNotFoundError } from "./types";
import type { DataStore } from "./useDataStore";

/**
 * Set actions of a workout item (add, update, delete) - optimistic UI + IndexedDB
 * updates and an offline sync queue.
 */
export function useWorkoutSetActions(store: DataStore) {
  const {
    workoutsRef,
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

  // A card may still hold the temp id of an item or set the server has just numbered (#507).
  const same = useCallback((id: string, given: string) => id === given || id === getRealId(given), [getRealId]);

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
        ?.items.find((item) => same(item.id, itemId))?.exerciseId;
      // Temporary ID
      const tempSetId = `temp_set_${Date.now()}`;

      // Optimistic update
      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: w.items.map((item) => {
          if (!same(item.id, itemId)) return item;
          return {
            ...item,
            sets: [
              ...item.sets,
              {
                id: tempSetId,
                clientId: tempSetId,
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
            if (!same(item.id, itemId)) return item;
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
      same,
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
        ?.items.find((item) => item.sets.some((set) => same(set.id, setId)))?.exerciseId;
      // Find the original for rollback (from the ref, synchronously)
      const foundOriginalSet = workoutsRef.current
        .flatMap((w) => w.items)
        .flatMap((item) => item.sets)
        .find((s) => same(s.id, setId));
      const originalSet = foundOriginalSet ? { ...foundOriginalSet } : null;

      // Optimistic update
      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: w.items.map((item) => ({
          ...item,
          sets: item.sets.map((s) =>
            same(s.id, setId)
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
              sets: item.sets.map((s) => (same(s.id, setId) ? originalSet : s)),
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
      same,
      workoutsRef,
    ],
  );

  const deleteSet = useCallback(
    async (workoutId: string, itemId: string, setId: string) => {
      const realWorkoutId = getRealId(workoutId);
      // Ids may already be the server ones (sync swapped them during the undo window, #146).
      const isItem = (id: string) => same(id, itemId);
      const isSet = (id: string) => same(id, setId);
      const shouldRefreshStats =
        workoutsRef.current.find((workout) => workout.id === workoutId)?.status ===
        "COMPLETED";
      const exerciseId = workoutsRef.current
        .find((workout) => workout.id === workoutId)
        ?.items.find((item) => isItem(item.id))?.exerciseId;
      // Find the original for rollback (from the ref, synchronously)
      const foundOriginalSet = workoutsRef.current
        .flatMap((w) => w.items)
        .flatMap((item) => item.sets)
        .find((s) => isSet(s.id));
      const originalSet = foundOriginalSet ? { ...foundOriginalSet } : null;

      // Optimistic update
      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: w.items.map((item) => {
          if (!isItem(item.id)) return item;
          return {
            ...item,
            sets: item.sets.filter((s) => !isSet(s.id)),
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
              if (!isItem(item.id)) return item;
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
      same,
      workoutsRef,
    ],
  );

  return useMemo(
    () => ({ addSet, updateSet, deleteSet }),
    [addSet, updateSet, deleteSet],
  );
}
