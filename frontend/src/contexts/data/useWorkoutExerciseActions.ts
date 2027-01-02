import { useCallback, useMemo } from "react";
import { localStore } from "@/utils/localStore";
import type { Exercise, WorkoutItem } from "@/types";
import { machineGymMap, refreshGymMachines, type GymMachine } from "@/utils/gymMachines";
import type { Gym } from "@/utils/gyms";
import { gymNamesById, sameChain } from "@/utils/gymSearch";
import { homeGymId, isMachineExercise, lastSetupFor } from "@/utils/machineRatio";
import { machineOfWorkout } from "@/utils/myMachines";
import { newTempId } from "@/utils/tempId";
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
    queueSyncOperations,
    sendChange,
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
    async (workoutId: string, exercise: Pick<Exercise, "id" | "name" | "equipment">): Promise<ItemMachine | undefined> => {
      const exerciseId = exercise.id;
      if (!isMachineExercise(exercise.equipment)) return undefined;
      const all = workoutsRef.current;
      let machines = await localStore.getAll<GymMachine>("gymMachines").catch(() => []);
      // A fresh device has no machines until the first refresh lands: wait for it (bounded) when this exercise used one.
      if (machines.length === 0 && navigator.onLine && all.some((w) => w.items.some((i) => i.exerciseId === exerciseId && i.gymMachineId))) {
        await Promise.race([refreshGymMachines().catch(() => false), new Promise((resolve) => setTimeout(resolve, MACHINES_WAIT_MS))]);
        machines = await localStore.getAll<GymMachine>("gymMachines").catch(() => []);
      }
      const home = homeGymId(user?.defaultGymId ?? null, all);
      const gymKey = all.find((w) => w.id === workoutId)?.gymId ?? home;
      const names = gymNamesById(await localStore.getAll<Gym>("gyms").catch(() => []));
      const isBranch = (id: string) => gymKey !== null && id !== gymKey && sameChain(names[id], names[gymKey]);
      const last = lastSetupFor(all, exerciseId, gymKey, workoutId, machineGymMap(machines), home, isBranch, machineOfWorkout(all.find((w) => w.id === workoutId)?.items ?? [], machines, exercise));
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
      const tempItemId = newTempId("item");

      // Read the exercise from the ref (not from state, to avoid creating a dependency)
      const exercise = exercisesRef.current.find((e) => e.id === exerciseId);
      if (!exercise) throw new Error("Nie znaleziono ćwiczenia");
      // Without a given machine every create path (add, plan, swap) starts on the one last used here (#304).
      const machine = given ?? (await lastMachineFor(workoutId, exercise));

      // Optimistic update - add to the UI immediately, with no sets (the first set is a draftSet in the UI)
      const newItem = optimisticItem(workoutId, tempItemId, exercise, machine, supersetGroup);

      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: [
          ...w.items,
          { ...newItem, orderInWorkout: order ?? nextOrder(w.items) } as WorkoutItem,
        ],
      }));

      const answer = await sendChange(
        {
          type: "create",
          entity: "workoutItem",
          workoutId: realWorkoutId,
          endpoint: `/api/workouts/${realWorkoutId}/exercises`,
          method: "POST",
          data: {
            exerciseId,
            clientTempItemId: tempItemId,
            ...machine,
            ...(supersetGroup ? { supersetGroup } : {}),
            ...(order ? { orderInWorkout: order } : {}),
          },
        },
        { workout: updatedWorkout },
      );
      if (!answer) return;

      if (!answer.ok) {
        const rolledBackWorkout = applyWorkoutUpdate(workoutId, (w) => ({
          ...w,
          items: w.items.filter((i) => i.id !== tempItemId),
        }));
        if (rolledBackWorkout) await localStore.put("workouts", rolledBackWorkout);
        // The exercise (or the workout) is gone on the server, e.g. deleted
        // in the other client. Reconcile THIS workout; refreshWorkout purges
        // it only if the workout itself is gone.
        if (answer.status === 404) await refreshWorkout(realWorkoutId);
        return;
      }

      const created = answer.body?.data;
      if (created?.id) {
        idMappingRef.current.set(tempItemId, created.id);
        const remappedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
          ...w,
          items: w.items.map((item) =>
            item.id === tempItemId ? { ...item, id: created.id, previousNote: created.previousNote ?? null } : item,
          ),
        }));
        if (remappedWorkout) await localStore.put("workouts", remappedWorkout);
      }
      if (shouldRefreshStats) {
        await refreshStatsData();
        await invalidateProgressionCache(exerciseId);
      }
    },
    [
      applyWorkoutUpdate,
      exercisesRef,
      getRealId,
      idMappingRef,
      invalidateProgressionCache,
      lastMachineFor,
      refreshStatsData,
      refreshWorkout,
      sendChange,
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
      const known = entries.flatMap((entry) => {
        const exercise = exercisesRef.current.find((e) => e.id === entry.exerciseId);
        return exercise ? [{ exercise, supersetGroup: entry.supersetGroup, tempItemId: newTempId("item") }] : [];
      });
      if (known.length === 0) return;
      const added = await Promise.all(known.map(async (k) => ({ ...k, machine: await lastMachineFor(workoutId, k.exercise) })));
      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: [
          ...w.items,
          ...added.map((a, i) => ({ ...optimisticItem(workoutId, a.tempItemId, a.exercise, a.machine, a.supersetGroup), orderInWorkout: nextOrder(w.items) + i }) as WorkoutItem),
        ],
      }));
      await queueSyncOperations(
        added.map((a) => ({
          type: "create" as const,
          entity: "workoutItem" as const,
          workoutId: realWorkoutId,
          endpoint: `/api/workouts/${realWorkoutId}/exercises`,
          method: "POST",
          data: { exerciseId: a.exercise.id, clientTempItemId: a.tempItemId, ...a.machine, ...(a.supersetGroup ? { supersetGroup: a.supersetGroup } : {}) },
        })),
        { workout: updatedWorkout },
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

      // An item the server has not numbered yet: its create stays in the queue (it may have reached the server with
      // the answer lost) and the delete goes behind it, or a zombie item would be left there.
      const answer = await sendChange(
        {
          type: "delete",
          entity: "workoutItem",
          workoutId: realWorkoutId,
          endpoint: `/api/workouts/items/${getRealId(itemId)}`,
          method: "DELETE",
        },
        { workout: updatedWorkout },
      );
      if (!answer) return;
      if (answer.status === 404) {
        // Already gone on the server (e.g. removed in the other client):
        // reconcile THIS workout (do not purge the whole one).
        await refreshWorkout(realWorkoutId);
        return;
      }
      if (!answer.ok) {
        if (originalItem) {
          const restoredWorkout = applyWorkoutUpdate(workoutId, (w) => ({
            ...w,
            items: [...w.items, originalItem].sort((a, b) => a.orderInWorkout - b.orderInWorkout),
          }));
          if (restoredWorkout) await localStore.put("workouts", restoredWorkout);
        }
        throw new Error("Nie udało się usunąć ćwiczenia z treningu");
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
      refreshStatsData,
      refreshWorkout,
      sendChange,
      workoutsRef,
    ],
  );

  const updateWorkoutItem = useCallback(
    async (workoutId: string, itemId: string, data: { notes?: string | null } | ItemMachine | { supersetGroup: string | null }) => {
      const realWorkoutId = getRealId(workoutId);
      const originalWorkout = workoutsRef.current.find((w) => w.id === workoutId);
      // A note saved while its card goes away with a deleted workout has nowhere to go.
      if (!originalWorkout && !workoutsRef.current.some((w) => w.id === realWorkoutId)) return;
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

      const answer = await sendChange(
        {
          type: "update",
          entity: "workoutItem",
          workoutId: realWorkoutId,
          endpoint: `/api/workouts/items/${getRealId(itemId)}`,
          method: "PATCH",
          data,
        },
        { workout: updatedWorkout },
      );
      if (!answer || answer.ok) return;
      if (answer.status === 404) {
        // Gone on the server (e.g. removed in the other client): reconcile
        // THIS workout (do not purge the whole one).
        await refreshWorkout(realWorkoutId);
        return;
      }
      if (!originalItem) return;
      // Only the refused fields go back: a set added meanwhile must stay.
      const before = Object.fromEntries(Object.keys(data).map((key) => [key, originalItem[key as keyof WorkoutItem]]));
      const restoredWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: w.items.map((item) => (item.id === itemId ? { ...item, ...before } : item)),
      }));
      if (restoredWorkout) await localStore.put("workouts", restoredWorkout);
    },
    [applyWorkoutUpdate, getRealId, refreshWorkout, sendChange, workoutsRef],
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
