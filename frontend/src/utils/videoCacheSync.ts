import { diffCache } from "./videoCache";

/** Cache Storage bucket for favourite-plan exercise videos; the service worker serves it cache-first (vite.config.ts). */
export const VIDEO_CACHE = "gg-exercise-videos";

/** Make the video cache hold exactly `urls`: download the missing ones one at a time, evict the rest. Failures are silent (retried on the next sync). */
export async function syncFavoriteVideos(urls: string[], cacheStorage: CacheStorage | undefined = globalThis.caches): Promise<void> {
  if (!cacheStorage) return;
  const cache = await cacheStorage.open(VIDEO_CACHE);
  const cached = (await cache.keys()).map((r) => r.url);
  const { add, remove } = diffCache(cached, urls);
  for (const url of remove) await cache.delete(url);
  for (const url of add) await cache.add(url).catch(() => undefined);
}
