import { asc, eq, inArray } from "drizzle-orm";
import { API_BASE } from "@/api/config";
import { getProfile } from "@/db/repositories/profile";
import { getActiveWorkoutId } from "@/db/repositories/workouts";
import { exercises, planItems, plans, workoutItems } from "@/db/schema";
import type { Db } from "@/db/types";
import { photoUrlsToCache } from "@/domain/photoCache";
import { planKey } from "@/domain/planDays";

/** Photo URLs of the active workout's, the active plan's and the favourite plans' exercises (#143), from the local database. */
export function offlinePhotoUrls(db: Db, apiBase: string = API_BASE): string[] {
  const activeId = getActiveWorkoutId(db);
  const activeExerciseIds = activeId
    ? db
        .select({ id: workoutItems.exerciseId })
        .from(workoutItems)
        .where(eq(workoutItems.workoutId, activeId))
        .orderBy(asc(workoutItems.orderInWorkout))
        .all()
        .map((r) => r.id)
    : [];
  const activeKey = getProfile(db)?.activePlanKey ?? null;
  const kept = db
    .select({ id: plans.id, programId: plans.programId, isFavorite: plans.isFavorite })
    .from(plans)
    .all()
    .map((p) => ({ id: p.id, isFavorite: p.isFavorite, isActive: planKey(p) === activeKey }))
    .filter((p) => p.isFavorite || p.isActive);
  const items = kept.length
    ? db
        .select()
        .from(planItems)
        .where(
          inArray(
            planItems.planId,
            kept.map((p) => p.id),
          ),
        )
        .orderBy(asc(planItems.orderInPlan))
        .all()
    : [];
  const keptPlans = kept.map((p) => ({
    isFavorite: p.isFavorite,
    isActive: p.isActive,
    exerciseIds: items.filter((i) => i.planId === p.id).map((i) => i.exerciseId),
  }));
  const ids = [...new Set([...activeExerciseIds, ...items.map((i) => i.exerciseId)])];
  const rows = ids.length ? db.select({ id: exercises.id, photos: exercises.photos }).from(exercises).where(inArray(exercises.id, ids)).all() : [];
  return photoUrlsToCache({ plans: keptPlans, activeExerciseIds, exercises: rows }, apiBase);
}

/** expo-image `Image.prefetch`: resolves true when every URL is in the cache. */
export type Prefetch = (urls: string[]) => Promise<boolean>;

/**
 * Downloads the photos not fetched yet in this run into the disk cache that `ExercisePhotoButton` reads
 * (`cachePolicy="disk"`), so they show offline. A failed batch is tried again after the next sync.
 */
export function createPhotoPrefetcher(prefetch: Prefetch) {
  const done = new Set<string>();
  let running: Promise<void> | null = null;
  return (db: Db): Promise<void> => {
    if (running) return running;
    running = (async () => {
      const urls = offlinePhotoUrls(db).filter((u) => !done.has(u));
      if (urls.length === 0) return;
      if (await prefetch(urls).catch(() => false)) urls.forEach((u) => done.add(u));
    })().finally(() => {
      running = null;
    });
    return running;
  };
}
