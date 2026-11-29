// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";

const sync = vi.fn<(urls: string[]) => Promise<void>>(async () => undefined);
vi.mock("./videoCacheSync", () => ({ syncFavoriteVideos: (urls: string[]) => sync(urls) }));
import { useFavoriteVideoCache } from "./useFavoriteVideoCache";

const plans = [{ isFavorite: true, items: [{ exerciseId: "a" }] }];
const exercises = [{ id: "a", videoUrl: "exercise-videos/a.mp4" }];

describe("useFavoriteVideoCache", () => {
  it("does not touch the cache while local data is still loading (no wipe on launch)", () => {
    sync.mockClear();
    renderHook(() => useFavoriteVideoCache([], [], true));
    expect(sync).not.toHaveBeenCalled();
  });
  it("syncs the favourite-plan video URLs once data is loaded", () => {
    sync.mockClear();
    renderHook(() => useFavoriteVideoCache(plans, exercises, false));
    expect(sync).toHaveBeenCalledWith([expect.stringMatching(/\/uploads\/exercise-videos\/a\.mp4$/)]);
  });
});
