import { describe, expect, it, vi } from "vitest";
import { PHOTO_CACHE, prefetchPhotos, type PhotoPrefetchDeps } from "./photoPrefetch";

function fakeDeps(fetchImpl: (url: string) => Promise<Response>) {
  const stored = new Map<string, Response>();
  const cache = {
    match: vi.fn(async (url: string) => stored.get(url)),
    put: vi.fn(async (url: string, r: Response) => void stored.set(url, r)),
  };
  const open = vi.fn(async () => cache as unknown as Cache);
  const fetchMock = vi.fn((url: string) => fetchImpl(url));
  return { deps: { caches: { open }, fetch: fetchMock as unknown as typeof fetch } satisfies PhotoPrefetchDeps, stored, open, fetchMock };
}

describe("prefetchPhotos (#143)", () => {
  it("stores missing photos in the photo cache with cors and skips cached ones", async () => {
    const { deps, stored, open, fetchMock } = fakeDeps(async () => new Response("img", { status: 200 }));
    stored.set("https://api/uploads/a.jpg", new Response("old"));

    expect(await prefetchPhotos(["https://api/uploads/a.jpg", "https://api/uploads/b.jpg"], deps)).toBe(1);
    expect(open).toHaveBeenCalledWith(PHOTO_CACHE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("https://api/uploads/b.jpg", { mode: "cors" });
    expect(stored.has("https://api/uploads/b.jpg")).toBe(true);
  });

  it("skips errors and failed responses so the next call tries them again", async () => {
    const { deps, stored } = fakeDeps(async (url) => {
      if (url.endsWith("offline.jpg")) throw new TypeError("Failed to fetch");
      return new Response("", { status: 404 });
    });
    expect(await prefetchPhotos(["https://api/offline.jpg", "https://api/missing.jpg"], deps)).toBe(0);
    expect(stored.size).toBe(0);
  });

  it("never stores an opaque response, whose status cannot be checked", async () => {
    const opaque = { ok: false, status: 0, type: "opaque" } as Response;
    const { deps, stored } = fakeDeps(async () => opaque);
    expect(await prefetchPhotos(["https://cdn/x.jpg"], deps)).toBe(0);
    expect(stored.size).toBe(0);
  });
});
