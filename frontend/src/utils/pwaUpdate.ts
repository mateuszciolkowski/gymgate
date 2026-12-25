import { registerSW } from "virtual:pwa-register";

/**
 * Manual PWA updates. The service worker is registered in "prompt" mode: a new
 * version is downloaded and precached in the background but only activated when
 * the user taps the banner. The app therefore never reloads by itself in the
 * middle of a workout, and the old fully-cached version keeps working offline
 * until the new one is completely downloaded.
 *
 * The browser looks for a new worker only on a full page load, and an installed
 * PWA resumed from the background (iOS) never reloads, so the app asks for one
 * itself: whenever it becomes visible again and every 30 minutes while visible.
 */
type Listener = (needRefresh: boolean) => void;
export type PwaUpdateCheck = "update" | "latest" | "offline" | "unsupported";

export const UPDATE_INTERVAL_MS = 30 * 60 * 1000;
export const ACTIVATION_TIMEOUT_MS = 4000;

let needRefresh = false;
let applyUpdate: ((reloadPage?: boolean) => Promise<void>) | null = null;
let registration: ServiceWorkerRegistration | undefined;
const listeners = new Set<Listener>();

const updateInBackground = (): void => {
  if (document.visibilityState !== "visible" || !navigator.onLine) return;
  void registration?.update().catch(() => undefined);
};

export const initPwaUpdates = (): void => {
  applyUpdate = registerSW({
    immediate: true,
    onNeedRefresh() {
      needRefresh = true;
      listeners.forEach((cb) => cb(true));
    },
    onRegisteredSW(_swUrl, reg) {
      if (!reg) return;
      registration = reg;
      document.addEventListener("visibilitychange", updateInBackground);
      setInterval(updateInBackground, UPDATE_INTERVAL_MS);
    },
  });
};

/** Resolves once the worker leaves the "installing" state (installed, activating or redundant). */
const settled = (worker: ServiceWorker): Promise<void> =>
  new Promise((resolve) => {
    const onChange = () => {
      if (worker.state === "installing") return;
      worker.removeEventListener("statechange", onChange);
      resolve();
    };
    worker.addEventListener("statechange", onChange);
    onChange();
  });

/** Settings "Sprawdź aktualizację": asks the server for a new worker and waits until it is known whether one exists. */
export const checkForPwaUpdate = async (): Promise<PwaUpdateCheck> => {
  if (!registration) return "unsupported";
  if (!navigator.onLine) return "offline";
  if (needRefresh) return "update";
  try {
    await registration.update();
  } catch {
    return "offline";
  }
  if (registration.installing) await settled(registration.installing);
  return needRefresh || registration.waiting ? "update" : "latest";
};

export const subscribePwaUpdate = (cb: Listener): (() => void) => {
  listeners.add(cb);
  cb(needRefresh);
  return () => {
    listeners.delete(cb);
  };
};

/** Resolves when the worker took over, or after ACTIVATION_TIMEOUT_MS when the browser does not say so. */
const activated = (worker: ServiceWorker): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ACTIVATION_TIMEOUT_MS);
    worker.addEventListener("statechange", () => {
      if (worker.state === "activated") resolve();
    });
  });

/**
 * Installs the waiting version and reloads. The library reloads only a page that a worker already controlled when it
 * loaded, so after a first visit or a hard reload "Odśwież" did nothing: the reload is ours.
 */
export const applyPwaUpdate = async (reload = () => window.location.reload()): Promise<void> => {
  const waiting = registration?.waiting;
  const ready = waiting ? activated(waiting) : undefined;
  await applyUpdate?.(true);
  await ready;
  reload();
};
