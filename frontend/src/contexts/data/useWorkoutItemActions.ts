import { useMemo } from "react";
import type { DataStore } from "./useDataStore";
import { useWorkoutExerciseActions } from "./useWorkoutExerciseActions";
import { useWorkoutSetActions } from "./useWorkoutSetActions";

/**
 * Workout item and set actions - all with optimistic UI + IndexedDB
 * updates and an offline sync queue. Composed from the exercise actions
 * (add / remove / notes) and the set actions (add / update / delete).
 */
export function useWorkoutItemActions(store: DataStore) {
  const exerciseActions = useWorkoutExerciseActions(store);
  const setActions = useWorkoutSetActions(store);

  return useMemo(() => ({ ...exerciseActions, ...setActions }), [exerciseActions, setActions]);
}
