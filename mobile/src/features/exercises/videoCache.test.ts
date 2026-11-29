import { localVideoUri, syncFavoriteVideos, type VideoStore } from "./videoCache";

function fakeStore(initial: string[], failing: string[] = []): VideoStore & { files: Set<string> } {
  const files = new Set(initial);
  return {
    files,
    names: () => [...files],
    exists: (name) => files.has(name),
    uri: (name) => `file:///cache/exercise-videos/${name}`,
    download: async (url, name) => {
      files.add(name); // the native downloader writes into the destination as it streams
      if (failing.includes(url)) throw new Error("offline");
    },
    rename: (from, to) => {
      files.delete(from);
      files.add(to);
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

  it("an interrupted download leaves no file that counts as cached; leftovers are cleaned on the next sync", async () => {
    const store = fakeStore(["old.mp4.part"], ["https://x/a.mp4"]);
    await syncFavoriteVideos(["https://x/a.mp4"], store);
    expect([...store.files]).toEqual([]);
    expect(localVideoUri("https://x/a.mp4", store)).toBeNull();
  });

  it("localVideoUri points at the cached file, or null", () => {
    const store = fakeStore(["a.mp4"]);
    expect(localVideoUri("https://x/a.mp4", store)).toBe("file:///cache/exercise-videos/a.mp4");
    expect(localVideoUri("https://x/z.mp4", store)).toBeNull();
  });
});
