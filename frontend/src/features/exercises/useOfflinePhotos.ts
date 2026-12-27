import { useEffect, useMemo } from "react";
import { API_BASE } from "@/config/api";
import type { Exercise, Workout, WorkoutPlan } from "@/types";
import { photoUrlsToCache } from "@/utils/photoCache";
import { planKey } from "@/utils/planDays";
import { prefetchPhotos } from "@/utils/photoPrefetch";

/** Keeps the photos of the active plan's, the favourite plans' and the active workout's exercises in the offline cache (#143). */
export function useOfflinePhotos({
  plans,
  activePlanKey,
  exercises,
  activeWorkout,
  isOnline,
}: {
  plans: WorkoutPlan[];
  activePlanKey: string | null;
  exercises: Exercise[];
  activeWorkout: Workout | null;
  isOnline: boolean;
}): void {
  const urls = useMemo(
    () =>
      photoUrlsToCache(
        {
          plans: plans.map((p) => ({ isFavorite: p.isFavorite, isActive: planKey(p) === activePlanKey, exerciseIds: [...p.items].sort((a, b) => a.orderInPlan - b.orderInPlan).map((i) => i.exerciseId) })),
          activeExerciseIds: activeWorkout?.items.map((i) => i.exerciseId) ?? [],
          // The workout carries its exercises' photos even before the exercise list is loaded.
          exercises: [...exercises, ...(activeWorkout?.items.map((i) => i.exercise) ?? [])],
        },
        API_BASE,
      ),
    [plans, activePlanKey, exercises, activeWorkout],
  );
  const key = urls.join("\n");
  useEffect(() => {
    if (!isOnline || !key) return;
    void prefetchPhotos(key.split("\n")).catch((e) => console.warn("[photos] prefetch failed:", e));
  }, [key, isOnline]);
}
