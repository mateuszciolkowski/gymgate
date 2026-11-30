import { Directory, File, Paths } from "expo-file-system";
import { diffCache } from "@/domain/videoCache";

/** Minimal file store for cached exercise videos; injectable so the sync logic is testable without the native module. */
export interface VideoStore {
  names(): string[];
  exists(name: string): boolean;
  uri(name: string): string;
  download(url: string, name: string): Promise<void>;
  rename(from: string, to: string): void;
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
    rename: (from, to) => new File(dir, from).move(new File(dir, to)),
    remove: (name) => new File(dir, name).delete(),
  };
}

let store: VideoStore | null = null;
const defaultStore = () => (store ??= nativeStore());

/** Make the device cache hold exactly the videos of `urls` (favourite-plan exercises). One download at a time; failures are silent and retried on the next sync. */
// Downloads land in "<name>.part" and are renamed only when complete: on Android the downloader streams into the
// destination, so an interrupted download must never look like a cached video.
const PART = ".part";
let running: Promise<void> = Promise.resolve();

export function syncFavoriteVideos(urls: string[], s: VideoStore = defaultStore()): Promise<void> {
  running = running.then(() => syncOnce(urls, s)).catch(() => undefined); // one run at a time
  return running;
}

async function syncOnce(urls: string[], s: VideoStore): Promise<void> {
  const tryRemove = (name: string) => {
    try {
      s.remove(name);
    } catch {
      /* best-effort */
    }
  };
  const all = s.names();
  all.filter((n) => n.endsWith(PART)).forEach(tryRemove);
  const byName = new Map(urls.map((u) => [nameOf(u), u]));
  const { add, remove } = diffCache(all.filter((n) => !n.endsWith(PART)), [...byName.keys()]);
  remove.forEach(tryRemove);
  for (const name of add) {
    try {
      await s.download(byName.get(name)!, name + PART);
      s.rename(name + PART, name);
    } catch {
      tryRemove(name + PART);
    }
  }
}

/** Local file URI of a cached video, or null when it has to stream from the network. */
export function localVideoUri(url: string, s: VideoStore = defaultStore()): string | null {
  const name = nameOf(url);
  return s.exists(name) ? s.uri(name) : null;
}
