import { useEffect, useMemo } from "react";
import { resolveUploadUrl } from "./uploadUrl";
import { favoriteVideoUrls } from "./videoCache";
import { syncFavoriteVideos } from "./videoCacheSync";

/** Keeps favourite-plan exercise videos cached for offline playback. Waits for local data: an empty first render must not evict the cache. */
export function useFavoriteVideoCache(
  plans: Parameters<typeof favoriteVideoUrls>[0],
  exercises: Parameters<typeof favoriteVideoUrls>[1],
  isLoading: boolean,
): void {
  const urls = useMemo(() => favoriteVideoUrls(plans, exercises).map(resolveUploadUrl).join("\n"), [plans, exercises]);
  useEffect(() => {
    if (isLoading) return;
    void syncFavoriteVideos(urls ? urls.split("\n") : []).catch(() => undefined);
  }, [urls, isLoading]);
}
