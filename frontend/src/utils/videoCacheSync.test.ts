import { describe, expect, it, vi } from "vitest";
import { syncFavoriteVideos } from "./videoCacheSync";

function fakeCaches(initial: string[], failing: string[] = []) {
  const keys = new Set(initial);
  const cache = {
    keys: vi.fn(async () => [...keys].map((url) => ({ url }))),
    add: vi.fn(async (url: string) => { if (failing.includes(url)) throw new Error("offline"); keys.add(url); }),
    delete: vi.fn(async (url: string) => keys.delete(url)),
  };
  return { api: { open: vi.fn(async () => cache) } as unknown as CacheStorage, cache, keys };
}

describe("syncFavoriteVideos", () => {
  it("downloads new videos and evicts the ones no longer wanted", async () => {
    const f = fakeCaches(["https://x/a.mp4", "https://x/b.mp4"]);
    await syncFavoriteVideos(["https://x/b.mp4", "https://x/c.mp4"], f.api);
    expect([...f.keys].sort()).toEqual(["https://x/b.mp4", "https://x/c.mp4"]);
  });

  it("a failed download does not stop the others", async () => {
    const f = fakeCaches([], ["https://x/a.mp4"]);
    await syncFavoriteVideos(["https://x/a.mp4", "https://x/b.mp4"], f.api);
    expect([...f.keys]).toEqual(["https://x/b.mp4"]);
  });
});
