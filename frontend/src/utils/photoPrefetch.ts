/** Cache Storage bucket of exercise photos; the service worker serves images from it first (vite.config.ts). */
export const PHOTO_CACHE = "exercise-photos";

export interface PhotoPrefetchDeps {
  caches: Pick<CacheStorage, "open">;
  fetch: typeof fetch;
}

/**
 * Puts the photos not cached yet into PHOTO_CACHE so they show offline (#143). `no-cors` because the photos may
 * come from another origin than the PWA (API host, CDN), exactly as an `<img>` loads them. Failures are skipped:
 * the next call tries them again.
 */
export async function prefetchPhotos(urls: string[], deps?: PhotoPrefetchDeps): Promise<number> {
  const d = deps ?? (typeof caches === "undefined" ? null : { caches, fetch: fetch.bind(globalThis) });
  if (!d || urls.length === 0) return 0;
  const cache = await d.caches.open(PHOTO_CACHE);
  let stored = 0;
  for (const url of urls) {
    if (await cache.match(url)) continue;
    try {
      const response = await d.fetch(url, { mode: "no-cors" });
      // An opaque response (status 0) is fine; a readable one must be a success.
      if (response.type !== "opaque" && !response.ok) continue;
      await cache.put(url, response);
      stored++;
    } catch {
      // Offline or refused: try again on the next call.
    }
  }
  return stored;
}
