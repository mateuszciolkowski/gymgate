import { sortPhotosByStage } from "./photoOrder";

export interface CachedPhoto {
  photoStage: string;
  photoUrl: string;
}

/** Absolute URLs stay; anything else is a file under the backend's `/uploads/` (same rule in the PWA and the app). */
export function resolvePhotoUrl(photoUrl: string, apiBase: string): string {
  if (/^https?:\/\//.test(photoUrl)) return photoUrl;
  return `${apiBase}/uploads/${photoUrl.replace(/^\/?uploads\//, "")}`;
}

/**
 * Photo URLs to keep for offline use (#143): exercises of the active workout first, then of the favourite plans in
 * plan order; each exercise's photos START → MIDDLE → END, no duplicates. Fixture: shared/parity/photoCache.json.
 */
export function photoUrlsToCache(
  input: {
    plans: Array<{ isFavorite: boolean; exerciseIds: string[] }>;
    activeExerciseIds: string[];
    exercises: Array<{ id: string; photos?: CachedPhoto[] | null }>;
  },
  apiBase: string,
): string[] {
  const photosById = new Map(input.exercises.map((e) => [e.id, e.photos ?? []]));
  const exerciseIds = [...input.activeExerciseIds, ...input.plans.filter((p) => p.isFavorite).flatMap((p) => p.exerciseIds)];
  const urls = new Set<string>();
  for (const id of exerciseIds) {
    for (const photo of sortPhotosByStage(photosById.get(id) ?? [])) urls.add(resolvePhotoUrl(photo.photoUrl, apiBase));
  }
  return [...urls];
}
