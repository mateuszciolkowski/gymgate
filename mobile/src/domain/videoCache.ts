/** Which exercise videos should live in the offline cache: those of exercises in the user's favourite plans. Mirrored in frontend/src/utils/videoCache.ts (parity: shared/parity/videoCache.json). */
export function favoriteVideoUrls(
  plans: { isFavorite: boolean; items: { exerciseId: string }[] }[],
  exercises: { id: string; videoUrl?: string | null }[],
): string[] {
  const byId = new Map(exercises.map((e) => [e.id, e.videoUrl]));
  const urls = new Set<string>();
  for (const p of plans) if (p.isFavorite) for (const i of p.items) { const u = byId.get(i.exerciseId); if (u) urls.add(u); }
  return [...urls].sort();
}

/** What to download and what to evict to go from the cached set to the wanted one. */
export function diffCache(cached: string[], wanted: string[]): { add: string[]; remove: string[] } {
  const c = new Set(cached), w = new Set(wanted);
  return { add: wanted.filter((u) => !c.has(u)), remove: cached.filter((u) => !w.has(u)) };
}
