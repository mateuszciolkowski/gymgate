import { sortPhotosByStage } from "./photoOrder";

export interface CachedPhoto {
  photoStage: string;
  photoUrl: string;
}

/**
 * A file under the backend's `/uploads/` is read from the current API, also when the row holds the full URL of another
 * of our hosts (dev and prod share the rows). Other absolute URLs stay. Same rule in the PWA and the app.
 */
export function resolvePhotoUrl(photoUrl: string, apiBase: string): string {
  const own = /^https?:\/\/[^/]+\/uploads\/(exercise-photos\/.+)$/.exec(photoUrl);
  if (own) return `${apiBase}/uploads/${own[1]}`;
  if (/^https?:\/\//.test(photoUrl)) return photoUrl;
  return `${apiBase}/uploads/${photoUrl.replace(/^\/?uploads\//, "")}`;
}

/**
 * Photo URLs to keep for offline use (#143): exercises of the active workout first, then of the active plan (the next
 * workout), then of the favourite plans, in plan order; each exercise's photos START → MIDDLE → END, no duplicates. Fixture: shared/parity/photoCache.json.
 */
export function photoUrlsToCache(
  input: {
    plans: Array<{ isFavorite: boolean; isActive?: boolean; exerciseIds: string[] }>;
    activeExerciseIds: string[];
    exercises: Array<{ id: string; photos?: CachedPhoto[] | null }>;
  },
  apiBase: string,
): string[] {
  const photosById = new Map(input.exercises.map((e) => [e.id, e.photos ?? []]));
  const plans = [...input.plans.filter((p) => p.isActive), ...input.plans.filter((p) => p.isFavorite)];
  const exerciseIds = [...input.activeExerciseIds, ...plans.flatMap((p) => p.exerciseIds)];
  const urls = new Set<string>();
  for (const id of exerciseIds) {
    for (const photo of sortPhotosByStage(photosById.get(id) ?? [])) urls.add(resolvePhotoUrl(photo.photoUrl, apiBase));
  }
  return [...urls];
}
