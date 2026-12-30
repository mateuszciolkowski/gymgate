import { useCallback, useMemo } from "react";
import { newTempId } from "@/utils/tempId";
import type { DataStore } from "./useDataStore";

/**
 * Set actions of a workout item (add, update, delete): the screen at once, then `sendChange`, which keeps the change
 * on the device until the server has answered (ADR 124). A refused set stays too, so nothing is rolled back here.
 */
export function useWorkoutSetActions(store: DataStore) {
  const {
    workoutsRef,
    idMappingRef,
    applyWorkoutUpdate,
    getRealId,
    sendChange,
    invalidateProgressionCache,
    refreshStatsData,
    refreshWorkout,
  } = store;

  // A card may still hold the temp id of an item or set the server has just numbered (#507).
  const same = useCallback((id: string, given: string) => id === given || id === getRealId(given), [getRealId]);

  /** After the server's answer: a set gone there reconciles THIS workout (never purges it), a finished workout has new stats. */
  const afterAnswer = useCallback(
    async (realWorkoutId: string, status: number, completed: boolean, exerciseId: string | undefined) => {
      if (status === 404) {
        await refreshWorkout(realWorkoutId);
      } else if (completed) {
        await refreshStatsData();
        await invalidateProgressionCache(exerciseId);
      }
    },
    [invalidateProgressionCache, refreshStatsData, refreshWorkout],
  );

  const addSet = useCallback(
    async (
      workoutId: string,
      itemId: string,
      data: { weight: number; repetitions: number; durationSeconds?: number; warmUp?: boolean; repsInReserve?: number; setNumber: number },
    ) => {
      const realWorkoutId = getRealId(workoutId);
      const workout = workoutsRef.current.find((w) => same(w.id, workoutId));
      const exerciseId = workout?.items.find((item) => same(item.id, itemId))?.exerciseId;
      const tempSetId = newTempId("set");
      const now = new Date().toISOString();

      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: w.items.map((item) =>
          same(item.id, itemId)
            ? {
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
                    durationSeconds: data.durationSeconds ?? null,
                    warmUp: data.warmUp ?? false,
                    repsInReserve: data.repsInReserve ?? null,
                    createdAt: now,
                    updatedAt: now,
                  },
                ],
              }
            : item,
        ),
      }));

      const answer = await sendChange(
        {
          type: "create",
          entity: "set",
          workoutId: realWorkoutId,
          endpoint: `/api/workouts/items/${getRealId(itemId)}/sets`,
          method: "POST",
          data: { ...data, clientTempSetId: tempSetId },
        },
        { workout: updatedWorkout },
      );
      if (!answer) return;
      if (answer.body?.data?.id) idMappingRef.current.set(tempSetId, answer.body.data.id);
      await afterAnswer(realWorkoutId, answer.status, workout?.status === "COMPLETED", exerciseId);
    },
    [afterAnswer, applyWorkoutUpdate, getRealId, idMappingRef, same, sendChange, workoutsRef],
  );

  const updateSet = useCallback(
    async (
      workoutId: string,
      setId: string,
      data: { weight?: number; repetitions?: number; durationSeconds?: number; warmUp?: boolean; repsInReserve?: number | null },
    ) => {
      const realWorkoutId = getRealId(workoutId);
      const workout = workoutsRef.current.find((w) => same(w.id, workoutId));
      const exerciseId = workout?.items.find((item) => item.sets.some((set) => same(set.id, setId)))?.exerciseId;

      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: w.items.map((item) => ({
          ...item,
          sets: item.sets.map((s) =>
            same(s.id, setId)
              ? {
                  ...s,
                  weight: data.weight !== undefined ? String(data.weight) : s.weight,
                  repetitions: data.repetitions !== undefined ? data.repetitions : s.repetitions,
                  durationSeconds: data.durationSeconds !== undefined ? data.durationSeconds : s.durationSeconds,
                  warmUp: data.warmUp ?? s.warmUp,
                  repsInReserve: data.repsInReserve !== undefined ? data.repsInReserve : s.repsInReserve,
                }
              : s,
          ),
        })),
      }));

      const answer = await sendChange(
        {
          type: "update",
          entity: "set",
          workoutId: realWorkoutId,
          endpoint: `/api/workouts/sets/${getRealId(setId)}`,
          method: "PATCH",
          data,
        },
        { workout: updatedWorkout },
      );
      if (answer) await afterAnswer(realWorkoutId, answer.status, workout?.status === "COMPLETED", exerciseId);
    },
    [afterAnswer, applyWorkoutUpdate, getRealId, same, sendChange, workoutsRef],
  );

  const deleteSet = useCallback(
    async (workoutId: string, itemId: string, setId: string) => {
      const realWorkoutId = getRealId(workoutId);
      const workout = workoutsRef.current.find((w) => same(w.id, workoutId));
      const exerciseId = workout?.items.find((item) => same(item.id, itemId))?.exerciseId;

      const updatedWorkout = applyWorkoutUpdate(workoutId, (w) => ({
        ...w,
        items: w.items.map((item) =>
          same(item.id, itemId) ? { ...item, sets: item.sets.filter((s) => !same(s.id, setId)) } : item,
        ),
      }));

      // A set the server has not numbered yet: its create stays in the queue (it may have reached the server with the
      // answer lost) and the delete goes behind it, or a zombie set would be left there.
      const answer = await sendChange(
        {
          type: "delete",
          entity: "set",
          workoutId: realWorkoutId,
          endpoint: `/api/workouts/sets/${getRealId(setId)}`,
          method: "DELETE",
        },
        { workout: updatedWorkout },
      );
      if (answer) await afterAnswer(realWorkoutId, answer.status, workout?.status === "COMPLETED", exerciseId);
    },
    [afterAnswer, applyWorkoutUpdate, getRealId, same, sendChange, workoutsRef],
  );

  return useMemo(
    () => ({ addSet, updateSet, deleteSet }),
    [addSet, updateSet, deleteSet],
  );
}
