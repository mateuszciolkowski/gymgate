import { useCallback, useMemo } from "react";
import { localStore } from "@/utils/localStore";
import { authFetch, getAuthHeaders } from "@/utils/auth";
import { API_BASE } from "@/config/api";
import type { Exercise, WorkoutItem } from "@/types";
import { machineGymMap, refreshGymMachines, sendQueuedGymMachine, type GymMachine } from "@/utils/gymMachines";
import { homeGymId, isMachineExercise, lastSetupFor } from "@/utils/machineRatio";
import { WorkoutNotFoundError } from "./types";
import type { DataStore } from "./useDataStore";

/** How long a new item waits for the first machines refresh on a fresh device before it starts on standard. */
const MACHINES_WAIT_MS = 3000;

/** The machine an item was done on and whether it is "the same ratio as usual" (#304). */
export interface ItemMachine {
  gymMachineId: string | null;
  usualRatio: boolean;
}

/** Like the server: the highest order + 1, not the count, so a removed exercise leaves no two in one place. */
const nextOrder = (items: readonly WorkoutItem[]) => Math.max(0, ...items.map((i) => i.orderInWorkout)) + 1;

/** A just added exercise as the UI shows it until the server answers; its order is set by the caller. */
const optimisticItem = (workoutId: string, tempItemId: string, exercise: Exercise, machine: ItemMachine | undefined, supersetGroup?: string | null) => {
  const now = new Date().toISOString();
  return {
    id: tempItemId,
    clientId: tempItemId,
    workoutId,
    exerciseId: exercise.id,
    orderInWorkout: 0,
    notes: null,
    previousNote: null,
    createdAt: now,
    updatedAt: now,
    exercise: {
      id: exercise.id,
      name: exercise.name,
      muscleGroups: exercise.muscleGroups,
      description: exercise.description,
      photos: exercise.photos,
      equipment: exercise.equipment,
    },
    sets: [],
    ...machine,
    ...(supersetGroup ? { supersetGroup } : {}),
  };
};

/**
 * Exercise actions of a workout (add, remove, notes, machine) - optimistic UI + IndexedDB
 * updates and an offline sync queue.
 */
export function useWorkoutExerciseActions(store: DataStore) {
  const {
    user,
    workoutsRef,
    exercisesRef,
    idMappingRef,
    applyWorkoutUpdate,
    getRealId,
    isOfflineError,
    mustQueue,
    queueSyncOperation,
    queueSyncOperations,
    invalidateProgressionCache,
    refreshStatsData,
    refreshWorkout,
  } = store;

  /**
   * The machine a new item of a machine-type exercise starts on (#304): the one of the newest item of the exercise at
   * the workout's gym (lastSetupFor), as the app's insertItem. Undefined for the standard machine, so the request keeps
   * its old shape.
   */
  const lastMachineFor = useCallback(
    async (workoutId: string, exerciseId: string, equipment: string | null | undefined): Promise<ItemMachine | undefined> => {
      if (!isMachineExercise(equipment)) return undefined;
      const all = workoutsRef.current;
      let machines = await localStore.getAll<GymMachine>("gymMachines").catch(() => []);
      // A fresh device has no machines until the first refresh lands: wait for it (bounded) when this exercise used one.
      if (machines.length === 0 && navigator.onLine && all.some((w) => w.items.some((i) => i.exerciseId === exerciseId && i.gymMachineId))) {
        await Promise.race([refreshGymMachines().catch(() => false), new Promise((resolve) => setTimeout(resolve, MACHINES_WAIT_MS))]);
        machines = await localStore.getAll<GymMachine>("gymMachines").catch(() => []);
      }
      const home = homeGymId(user?.defaultGymId ?? null, all);
      const gymKey = all.find((w) => w.id === workoutId)?.gymId ?? home;
      const last = lastSetupFor(all, exerciseId, gymKey, workoutId, machineGymMap(machines), home);
      return last.gymMachineId !== null || last.usualRatio ? last : undefined;
    },
    [user?.defaultGymId, workoutsRef],
  );

  const addExerciseToWorkout = useCallback(
    async (workoutId: string, exerciseId: string, given?: ItemMachine, supersetGroup?: string | null, order?: number) => {
      const realWorkoutId = getRealId(workoutId);
      const shouldRefreshStats =
        workoutsRef.current.find((workout) => workout.id === workoutId)?.status ===
        "COMPLETED";
      const tempItemId = `temp_item_${Date.now()}`;

      // Read the exercise from the ref (not from state, to avoid creating a dependency)
      const exercise = exercisesRef.current.find((e) => e.id === exerciseId);
      if (!exercise) throw new Error("Nie znaleziono ćwiczenia");
      // Without a given machine every create path (add, plan, swap) starts on the one last used here (#304).
      const machine = given ?? (await lastMachineFor(workoutId, exerciseId, exercise.equipment));

      // Optimistic update - add to the UI immediately, with no sets (the first set is a draftSet in the UI)
      const newItem = optimisticItem(workoutId, tempItemId, exercise, machine, supersetGroup);

      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: [
          ...w.items,
          { ...newItem, orderInWorkout: order ?? nextOrder(w.items) } as WorkoutItem,
        ],
      }));
      if (updatedWorkout) {
        await localStore.put("workouts", updatedWorkout);
      }

      const syncPayload = {
        exerciseId,
        clientTempItemId: tempItemId,
        ...machine,
        ...(supersetGroup ? { supersetGroup } : {}),
        ...(order ? { orderInWorkout: order } : {}),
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
        await sendQueuedGymMachine(machine?.gymMachineId).catch(() => {});
        const response = await authFetch(
          `${API_BASE}/api/workouts/${realWorkoutId}/exercises`,
          {
            method: "POST",
            headers: getAuthHeaders(),
            body: JSON.stringify({ exerciseId, clientId: tempItemId, ...machine, ...(supersetGroup ? { supersetGroup } : {}), ...(order ? { orderInWorkout: order } : {}) }),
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
        if (!response.ok) throw new Error("Nie udało się dodać ćwiczenia");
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
      lastMachineFor,
      mustQueue,
      queueSyncOperation,
      refreshStatsData,
      refreshWorkout,
      workoutsRef,
    ],
  );

  /**
   * Several exercises at once, in order (ADR 076: a plan's exercises when its workout starts, "Dodaj wszystkie"): one
   * optimistic update, then all requests through the sync queue, so a weak connection cannot leave half of them out.
   * An exercise not on this device (deleted) is left out.
   */
  const addExercisesToWorkout = useCallback(
    async (workoutId: string, entries: ReadonlyArray<{ exerciseId: string; supersetGroup?: string | null }>) => {
      const realWorkoutId = getRealId(workoutId);
      const base = Date.now();
      const known = entries.flatMap((entry, i) => {
        const exercise = exercisesRef.current.find((e) => e.id === entry.exerciseId);
        return exercise ? [{ exercise, supersetGroup: entry.supersetGroup, tempItemId: `temp_item_${base}_${i}` }] : [];
      });
      if (known.length === 0) return;
      const added = await Promise.all(known.map(async (k) => ({ ...k, machine: await lastMachineFor(workoutId, k.exercise.id, k.exercise.equipment) })));
      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: [
          ...w.items,
          ...added.map((a, i) => ({ ...optimisticItem(workoutId, a.tempItemId, a.exercise, a.machine, a.supersetGroup), orderInWorkout: nextOrder(w.items) + i }) as WorkoutItem),
        ],
      }));
      if (updatedWorkout) await localStore.put("workouts", updatedWorkout);
      if (navigator.onLine) await Promise.all(added.map((a) => sendQueuedGymMachine(a.machine?.gymMachineId).catch(() => {})));
      await queueSyncOperations(
        added.map((a) => ({
          type: "create" as const,
          entity: "workoutItem" as const,
          workoutId: realWorkoutId,
          endpoint: `/api/workouts/${realWorkoutId}/exercises`,
          method: "POST",
          data: { exerciseId: a.exercise.id, clientTempItemId: a.tempItemId, ...a.machine, ...(a.supersetGroup ? { supersetGroup: a.supersetGroup } : {}) },
        })),
      );
    },
    [applyWorkoutUpdate, exercisesRef, getRealId, lastMachineFor, queueSyncOperations],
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
            throw new Error("Nie udało się usunąć ćwiczenia z treningu");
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
    async (workoutId: string, itemId: string, data: { notes?: string | null } | ItemMachine | { supersetGroup: string | null }) => {
      const realWorkoutId = getRealId(workoutId);
      const originalWorkout = workoutsRef.current.find((w) => w.id === workoutId);
      const originalItem = originalWorkout?.items.find((i) => i.id === itemId);

      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: w.items.map((item) => {
          if (item.id !== itemId) return item;
          return {
            ...item,
            ...data,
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
        if ("gymMachineId" in data) await sendQueuedGymMachine(data.gymMachineId).catch(() => {});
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
          throw new Error("Nie udało się zapisać notatki");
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

  /** Changes the machine of an item wherever it is; a PATCH of just these fields leaves the rest unchanged. */
  const setItemMachine = useCallback(
    async (itemId: string, machine: ItemMachine) => {
      const workout = workoutsRef.current.find((w) => w.items.some((i) => i.id === itemId));
      if (!workout) return;
      await updateWorkoutItem(workout.id, itemId, { gymMachineId: machine.gymMachineId, usualRatio: machine.usualRatio });
    },
    [updateWorkoutItem, workoutsRef],
  );

  /** Links or unlinks items of a workout (#341); each item is its own optimistic PATCH of just `supersetGroup`. */
  const setItemsSuperset = useCallback(
    async (workoutId: string, changes: Array<{ itemId: string; supersetGroup: string | null }>) => {
      for (const { itemId, supersetGroup } of changes) {
        await updateWorkoutItem(workoutId, itemId, { supersetGroup });
        // updateWorkoutItem rolls a server error back without throwing: stop, so the caller shows its error.
        const item = workoutsRef.current.find((w) => w.id === workoutId)?.items.find((i) => i.id === itemId);
        if (item && (item.supersetGroup ?? null) !== supersetGroup) throw new Error("Nie udało się zapisać superserii");
      }
    },
    [updateWorkoutItem, workoutsRef],
  );

  return useMemo(
    () => ({ addExerciseToWorkout, addExercisesToWorkout, removeExerciseFromWorkout, updateWorkoutItem, setItemMachine, setItemsSuperset }),
    [addExerciseToWorkout, addExercisesToWorkout, removeExerciseFromWorkout, updateWorkoutItem, setItemMachine, setItemsSuperset],
  );
}
