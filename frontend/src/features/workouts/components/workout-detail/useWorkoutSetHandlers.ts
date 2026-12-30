import { useCallback, type RefObject } from "react";
import { WorkoutNotFoundError } from "@/contexts/data";
import type { Workout, WorkoutItem } from "@/types";
import { startsRestAfterSet } from "@/utils/superset";
import { dismissRestOffer, startRest } from "./restTimerStore";
import { useUndoableSetDelete } from "./useUndoableSetDelete";

interface Params {
  workoutRef: RefObject<Workout | null | undefined>;
  workoutId: string;
  onBack: () => void;
  addSet: (itemId: string, data: { weight: number; repetitions: number; durationSeconds?: number; warmUp?: boolean; repsInReserve?: number; setNumber: number }) => Promise<unknown>;
  updateSet: (setId: string, data: { weight?: number; repetitions?: number; durationSeconds?: number; warmUp?: boolean; repsInReserve?: number | null }) => Promise<unknown>;
  deleteSet: (itemId: string, setId: string) => Promise<unknown>;
  deleteExercise: (itemId: string) => Promise<unknown>;
  /** The plan exercise to skip along with a deleted one (#653); null for a plain delete. */
  skipWith?: (item: WorkoutItem) => string | null;
  skipPlanExercise?: (exerciseId: string) => Promise<unknown>;
  addExercise: (data: { exerciseId: string; supersetGroup?: string | null }) => Promise<unknown>;
  /** What adding an exercise adds (#341): the exercise and, when the plan pairs it, its partner; default just the exercise. */
  entriesFor?: (exerciseId: string, inWorkoutExerciseIds: string[]) => Array<{ exerciseId: string; supersetGroup?: string | null }>;
}

/** Set and exercise handlers of the workout screen; a vanished workout sends the user back. */
export function useWorkoutSetHandlers({ workoutRef, workoutId, onBack, addSet, updateSet, deleteSet, deleteExercise, skipWith, skipPlanExercise, addExercise, entriesFor }: Params) {
  const handleAddSet = useCallback(
    async (itemId: string, data: { weight: number; repetitions: number; durationSeconds?: number; warmUp?: boolean; repsInReserve?: number }) => {
      const targetItem = workoutRef.current?.items.find((i) => i.id === itemId || i.clientId === itemId);
      // Like the server: the highest number + 1, not the count, so a deleted middle set leaves no duplicate.
      const nextSetNumber = Math.max(0, ...(targetItem?.sets.map((s) => s.setNumber) ?? [])) + 1;
      try {
        await addSet(itemId, { ...data, setNumber: nextSetNumber });
        // A saved set starts the rest countdown (#339), except after the first exercise of a superset pair (#341).
        const sorted = [...(workoutRef.current?.items ?? [])].sort((a, b) => a.orderInWorkout - b.orderInWorkout);
        if (startsRestAfterSet(sorted, sorted.findIndex((i) => i.id === itemId))) startRest(workoutId);
      } catch (error) {
        if (error instanceof WorkoutNotFoundError) {
          onBack();
        }
      }
    },
    [addSet, onBack, workoutId],
  );

  const commitDeleteSet = useCallback(
    async (itemId: string, setId: string | null) => {
      try {
        if (setId !== null) await deleteSet(itemId, setId);
        else {
          const item = workoutRef.current?.items.find((i) => i.id === itemId || i.clientId === itemId);
          const slot = item ? skipWith?.(item) : null;
          // Without the skip "Kolejne z planu" would offer the same exercise again (#653).
          await Promise.all([slot && skipPlanExercise?.(slot), deleteExercise(itemId)]);
        }
      } catch (error) {
        if (error instanceof WorkoutNotFoundError) {
          onBack();
        }
      }
    },
    [deleteExercise, deleteSet, onBack, skipPlanExercise, skipWith, workoutRef],
  );

  // The bin button and the swipe both end here and stay undoable for a few seconds (ADR 023).
  const { pending: pendingSetDelete, request: requestDelete, undo: undoDeleteSet, flush: flushPendingSetDelete } = useUndoableSetDelete(commitDeleteSet);
  // A deleted set takes the timer offer with it, as in the app.
  const handleDeleteSet = useCallback((itemId: string, setId: string | null) => {
    dismissRestOffer();
    requestDelete(itemId, setId);
  }, [requestDelete]);

  const handleUpdateSet = useCallback(
    async (setId: string, data: { weight?: number; repetitions?: number; durationSeconds?: number; warmUp?: boolean; repsInReserve?: number | null }) => {
      try { await updateSet(setId, data); } catch (error) {
        if (error instanceof WorkoutNotFoundError) {
          onBack();
        }
      }
    },
    [onBack, updateSet],
  );

  // Bin or swipe: no question, the toast offers "Cofnij" instead (ADR 023).
  const handleDeleteExercise = useCallback((itemId: string) => handleDeleteSet(itemId, null), [handleDeleteSet]);

  // "Zamień" (#295): the chosen exercise takes the place of the item; both optimistic and queued offline.
  const handleSwapExercise = useCallback(
    async (itemId: string, exerciseId: string) => {
      try {
        const others = (workoutRef.current?.items ?? []).filter((i) => i.id !== itemId).map((i) => i.exerciseId);
        const order = workoutRef.current?.items.find((i) => i.id === itemId)?.orderInWorkout;
        const entries = entriesFor?.(exerciseId, others) ?? [{ exerciseId }];
        const addAll = async () => { for (const [i, entry] of entries.entries()) await addExercise({ exerciseId: entry.exerciseId, ...(entry.supersetGroup ? { supersetGroup: entry.supersetGroup } : {}), ...(i === 0 && order ? { order } : {}) }); };
        await Promise.all([deleteExercise(itemId), addAll()]);
      } catch (error) {
        if (error instanceof WorkoutNotFoundError) {
          onBack();
        }
      }
    },
    [addExercise, deleteExercise, onBack, entriesFor, workoutRef],
  );

  return {
    handleSwapExercise,
    pendingSetDelete,
    undoDeleteSet,
    flushPendingSetDelete,
    handleAddSet,
    handleDeleteSet,
    handleUpdateSet,
    handleDeleteExercise,
  };
}
