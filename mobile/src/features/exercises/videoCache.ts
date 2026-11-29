import { Directory, File, Paths } from "expo-file-system";
import { diffCache } from "@/domain/videoCache";

/** Minimal file store for cached exercise videos; injectable so the sync logic is testable without the native module. */
export interface VideoStore {
  names(): string[];
  exists(name: string): boolean;
  uri(name: string): string;
  download(url: string, name: string): Promise<void>;
  remove(name: string): void;
}

// Video file names are unique by convention (exercise-videos/<slug>_<id>[-vN].mp4), so the last path segment is the key.
const nameOf = (url: string) => url.split("/").pop() ?? url;

function nativeStore(): VideoStore {
  const dir = new Directory(Paths.cache, "exercise-videos");
  const ensure = () => {
    if (!dir.exists) dir.create({ intermediates: true });
  };
  return {
    names: () => (dir.exists ? dir.list().filter((f): f is File => f instanceof File).map((f) => f.name) : []),
    exists: (name) => new File(dir, name).exists,
    uri: (name) => new File(dir, name).uri,
    download: async (url, name) => {
      ensure();
      await File.downloadFileAsync(url, new File(dir, name));
    },
    remove: (name) => new File(dir, name).delete(),
  };
}

let store: VideoStore | null = null;
const defaultStore = () => (store ??= nativeStore());

/** Make the device cache hold exactly the videos of `urls` (favourite-plan exercises). One download at a time; failures are silent and retried on the next sync. */
export async function syncFavoriteVideos(urls: string[], s: VideoStore = defaultStore()): Promise<void> {
  const byName = new Map(urls.map((u) => [nameOf(u), u]));
  const { add, remove } = diffCache(s.names(), [...byName.keys()]);
  for (const name of remove) {
    try {
      s.remove(name);
    } catch {
      /* best-effort */
    }
  }
  for (const name of add) await s.download(byName.get(name)!, name).catch(() => undefined);
}

/** Local file URI of a cached video, or null when it has to stream from the network. */
export function localVideoUri(url: string, s: VideoStore = defaultStore()): string | null {
  const name = nameOf(url);
  return s.exists(name) ? s.uri(name) : null;
}
