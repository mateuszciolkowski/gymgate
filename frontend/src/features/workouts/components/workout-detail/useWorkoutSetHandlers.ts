import { useCallback, type RefObject } from "react";
import { WorkoutNotFoundError } from "@/contexts/data";
import type { Workout } from "@/types";
import { useUndoableSetDelete } from "./useUndoableSetDelete";

interface Params {
  workoutRef: RefObject<Workout | null | undefined>;
  onBack: () => void;
  addSet: (itemId: string, data: { weight: number; repetitions: number; setNumber: number }) => Promise<unknown>;
  updateSet: (setId: string, data: { weight?: number; repetitions?: number }) => Promise<unknown>;
  deleteSet: (itemId: string, setId: string) => Promise<unknown>;
  deleteExercise: (itemId: string) => Promise<unknown>;
}

/** Set and exercise handlers of the workout screen; a vanished workout sends the user back. */
export function useWorkoutSetHandlers({ workoutRef, onBack, addSet, updateSet, deleteSet, deleteExercise }: Params) {
  const handleAddSet = useCallback(
    async (itemId: string, data: { weight: number; repetitions: number }) => {
      const targetItem = workoutRef.current?.items.find((i) => i.id === itemId);
      const nextSetNumber = (targetItem?.sets.length ?? 0) + 1;
      try {
        await addSet(itemId, { ...data, setNumber: nextSetNumber });
      } catch (error) {
        if (error instanceof WorkoutNotFoundError) {
          onBack();
        }
      }
    },
    [addSet, onBack],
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

  // The set row asks for confirmation (button) or is swiped away; both end here and stay undoable for a few seconds.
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

  const handleDeleteExercise = useCallback(
    async (itemId: string) => {
      if (confirm("Czy na pewno chcesz usunąć to ćwiczenie z treningu?")) {
        try { await deleteExercise(itemId); } catch (error) {
          if (error instanceof WorkoutNotFoundError) {
            onBack();
          }
        }
      }
    },
    [deleteExercise, onBack],
  );

  // Swiping the exercise card (ADR 014): no question, the toast offers "Cofnij" instead.
  const handleSwipeDeleteExercise = useCallback((itemId: string) => handleDeleteSet(itemId, null), [handleDeleteSet]);

  return {
    handleSwipeDeleteExercise,
    pendingSetDelete,
    undoDeleteSet,
    flushPendingSetDelete,
    handleAddSet,
    handleDeleteSet,
    handleUpdateSet,
    handleDeleteExercise,
  };
}
