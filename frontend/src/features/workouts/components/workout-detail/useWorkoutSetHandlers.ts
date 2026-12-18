import { useCallback, type RefObject } from "react";
import { WorkoutNotFoundError } from "@/contexts/data";
import type { Workout } from "@/types";
import { startRest } from "./restTimerStore";
import { useUndoableSetDelete } from "./useUndoableSetDelete";

interface Params {
  workoutRef: RefObject<Workout | null | undefined>;
  workoutId: string;
  onBack: () => void;
  addSet: (itemId: string, data: { weight: number; repetitions: number; setNumber: number }) => Promise<unknown>;
  updateSet: (setId: string, data: { weight?: number; repetitions?: number }) => Promise<unknown>;
  deleteSet: (itemId: string, setId: string) => Promise<unknown>;
  deleteExercise: (itemId: string) => Promise<unknown>;
  addExercise: (data: { exerciseId: string }) => Promise<unknown>;
}

/** Set and exercise handlers of the workout screen; a vanished workout sends the user back. */
export function useWorkoutSetHandlers({ workoutRef, workoutId, onBack, addSet, updateSet, deleteSet, deleteExercise, addExercise }: Params) {
  const handleAddSet = useCallback(
    async (itemId: string, data: { weight: number; repetitions: number }) => {
      const targetItem = workoutRef.current?.items.find((i) => i.id === itemId);
      const nextSetNumber = (targetItem?.sets.length ?? 0) + 1;
      try {
        await addSet(itemId, { ...data, setNumber: nextSetNumber });
        startRest(workoutId); // a saved set starts the rest countdown (#339)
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
      try { await (setId === null ? deleteExercise(itemId) : deleteSet(itemId, setId)); } catch (error) {
        if (error instanceof WorkoutNotFoundError) {
          onBack();
        }
      }
    },
    [deleteExercise, deleteSet, onBack],
  );

  // The bin button and the swipe both end here and stay undoable for a few seconds (ADR 023).
  const { pending: pendingSetDelete, request: handleDeleteSet, undo: undoDeleteSet, flush: flushPendingSetDelete } = useUndoableSetDelete(commitDeleteSet);

  const handleUpdateSet = useCallback(
    async (setId: string, data: { weight?: number; repetitions?: number }) => {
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

  // "Zamień" (#295): the item goes, the chosen exercise is added at the end; both optimistic and queued offline.
  const handleSwapExercise = useCallback(
    async (itemId: string, exerciseId: string) => {
      try {
        await Promise.all([deleteExercise(itemId), addExercise({ exerciseId })]);
      } catch (error) {
        if (error instanceof WorkoutNotFoundError) {
          onBack();
        }
      }
    },
    [addExercise, deleteExercise, onBack],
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
