import { useCallback, useMemo } from "react";
import { localStore } from "@/utils/localStore";
import { authFetch, getAuthHeaders } from "@/utils/auth";
import { API_BASE } from "@/config/api";
import type { Exercise } from "@/types";
import { serverErrorText } from "@/utils/serverMessages";
import type { DataStore } from "./useDataStore";

/** Exercise actions: CRUD with offline support (temp IDs + sync queue). */
export function useExerciseActions(store: DataStore) {
  const {
    user,
    setExercises,
    getRealId,
    isOfflineError,
    applyExerciseUpdate,
    queueSyncOperation,
    removePendingOperationsReferencingTempId,
  } = store;

  const createExercise = useCallback(
    async (data: {
      name: string;
      muscleGroups: string[];
      primaryMuscleGroups?: string[];
      muscles?: string[];
      primaryMuscles?: string[];
      equipment?: string | null;
      compound?: boolean | null;
      description?: string;
      isGlobal?: boolean;
    }) => {
      try {
        const response = await authFetch(`${API_BASE}/api/exercises`, {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify(data),
        });

        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          throw new Error(serverErrorText(err, "Nie udało się dodać ćwiczenia"));
        }

        const result = await response.json();
        const newExercise = result.data;

        setExercises((prev) => [newExercise, ...prev]);
        await localStore.put("exercises", newExercise);

        return newExercise;
      } catch (error) {
        if (!isOfflineError(error)) throw error;

        const tempExerciseId = `temp_exercise_${Date.now()}`;
        const tempExercise: Exercise = {
          id: tempExerciseId,
          name: data.name,
          muscleGroups: data.muscleGroups,
          primaryMuscleGroups: data.primaryMuscleGroups,
          muscles: data.muscles,
          primaryMuscles: data.primaryMuscles,
          equipment: data.equipment ?? null,
          compound: data.compound ?? null,
          description: data.description || undefined,
          photos: [],
          creator: {
            id: user?.id || "offline-user",
            firstName: user?.firstName || "Offline",
            lastName: user?.lastName || "User",
            email: user?.email || "offline@example.com",
          },
        };

        setExercises((prev) => [tempExercise, ...prev]);
        await localStore.put("exercises", tempExercise);

        await queueSyncOperation({
          type: "create",
          entity: "exercise",
          endpoint: "/api/exercises",
          method: "POST",
          data: {
            ...data,
            clientTempId: tempExerciseId,
          },
        });

        return tempExercise;
      }
    },
    [
      isOfflineError,
      queueSyncOperation,
      setExercises,
      user?.email,
      user?.firstName,
      user?.id,
      user?.lastName,
    ],
  );

  const updateExercise = useCallback(
    async (id: string, data: Record<string, unknown>) => {
      const realExerciseId = getRealId(id);

      try {
        if (realExerciseId.startsWith("temp_")) {
          throw new TypeError("Temporary exercise id cannot be synced yet");
        }

        const response = await authFetch(
          API_BASE + "/api/exercises/" + realExerciseId,
          {
            method: "PATCH",
            headers: getAuthHeaders(),
            body: JSON.stringify(data),
          },
        );

        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          throw new Error(serverErrorText(err, "Nie udało się zapisać ćwiczenia"));
        }

        const result = await response.json();
        applyExerciseUpdate(id, () => result.data);
        await localStore.put("exercises", result.data);
      } catch (error) {
        if (!isOfflineError(error)) throw error;

        const updatedExercise = applyExerciseUpdate(id, (e) => ({
          ...e,
          ...data,
          updatedAt: new Date().toISOString(),
        } as Exercise));
        if (updatedExercise) {
          await localStore.put("exercises", updatedExercise);
        }

        await queueSyncOperation({
          type: "update",
          entity: "exercise",
          endpoint: "/api/exercises/" + realExerciseId,
          method: "PATCH",
          data,
        });
      }
    },
    [applyExerciseUpdate, getRealId, isOfflineError, queueSyncOperation],
  );

  const deleteExercise = useCallback(
    async (id: string) => {
      const realExerciseId = getRealId(id);

      if (!realExerciseId.startsWith("temp_")) {
        try {
          const response = await authFetch(
            API_BASE + "/api/exercises/" + realExerciseId,
            {
              method: "DELETE",
            },
          );

          if (!response.ok) {
            // e.g. 409 when other users' workouts or plans use it: the server's Polish text reaches the toast.
            const err = await response.json().catch(() => ({}));
            throw new Error(serverErrorText(err, "Nie udało się usunąć ćwiczenia"));
          }
        } catch (error) {
          if (!isOfflineError(error)) throw error;
          await queueSyncOperation({
            type: "delete",
            entity: "exercise",
            endpoint: "/api/exercises/" + realExerciseId,
            method: "DELETE",
          });
        }
      }

      if (id.startsWith("temp_")) {
        await removePendingOperationsReferencingTempId(id);
      }

      // After sync the row on the device has the server id while a screen may still hold the temp one: drop both.
      setExercises((prev) => prev.filter((e) => e.id !== id && e.id !== realExerciseId));
      await localStore.delete("exercises", id);
      if (realExerciseId !== id) await localStore.delete("exercises", realExerciseId);
    },
    [
      getRealId,
      isOfflineError,
      queueSyncOperation,
      removePendingOperationsReferencingTempId,
      setExercises,
    ],
  );

  return useMemo(
    () => ({ createExercise, updateExercise, deleteExercise, resolveExerciseId: getRealId }),
    [createExercise, updateExercise, deleteExercise, getRealId],
  );
}
