import { localVideoUri, syncFavoriteVideos, type VideoStore } from "./videoCache";

function fakeStore(initial: string[], failing: string[] = []): VideoStore & { files: Set<string> } {
  const files = new Set(initial);
  return {
    files,
    names: () => [...files],
    exists: (name) => files.has(name),
    uri: (name) => `file:///cache/exercise-videos/${name}`,
    download: async (url, name) => {
      if (failing.includes(url)) throw new Error("offline");
      files.add(name);
    },
    remove: (name) => void files.delete(name),
  };
}

describe("syncFavoriteVideos (app)", () => {
  it("downloads new videos and deletes the ones no longer in favourite plans", async () => {
    const store = fakeStore(["a.mp4", "b.mp4"]);
    await syncFavoriteVideos(["https://x/uploads/exercise-videos/b.mp4", "https://x/uploads/exercise-videos/c.mp4"], store);
    expect([...store.files].sort()).toEqual(["b.mp4", "c.mp4"]);
  });

  it("a failed download does not stop the others", async () => {
    const store = fakeStore([], ["https://x/a.mp4"]);
    await syncFavoriteVideos(["https://x/a.mp4", "https://x/b.mp4"], store);
    expect([...store.files]).toEqual(["b.mp4"]);
  });

  it("localVideoUri points at the cached file, or null", () => {
    const store = fakeStore(["a.mp4"]);
    expect(localVideoUri("https://x/a.mp4", store)).toBe("file:///cache/exercise-videos/a.mp4");
    expect(localVideoUri("https://x/z.mp4", store)).toBeNull();
  });
});
