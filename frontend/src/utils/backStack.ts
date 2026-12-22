/**
 * The browser's (or phone's) "back" inside the app (ADR 077). The app has no URLs per screen, so every open step - a tab
 * other than Start, a sub-screen, a dialog - registers a layer here and owns one history entry. Back closes the top layer;
 * on Start with nothing open it leaves the app, like the native app on Android.
 */
interface Layer {
  level: number;
  onBack: () => void;
}

/** What closes first: a dialog, then a step inside a screen, then the screen, then the tab. */
export const BACK_LEVEL = { tab: 0, screen: 1, inner: 2, dialog: 3 } as const;

const STATE_KEY = "ggDepth";
/** In case the browser drops a history.go() and no popstate comes. */
const TRAVERSAL_TIMEOUT_MS = 1000;

const layers: Layer[] = [];
let depth = 0;
let started = false;
let scheduled = false;
let traversal: ReturnType<typeof setTimeout> | null = null;

const readDepth = (): number => {
  const state: unknown = window.history.state;
  const value = state && typeof state === "object" ? (state as Record<string, unknown>)[STATE_KEY] : 0;
  return typeof value === "number" ? value : 0;
};

/** Makes the number of our history entries equal to the number of open layers. */
function reconcile(): void {
  scheduled = false;
  if (traversal) return; // runs again from popstate
  if (depth > layers.length) {
    traversal = setTimeout(() => {
      traversal = null;
      depth = readDepth();
      schedule();
    }, TRAVERSAL_TIMEOUT_MS);
    window.history.go(layers.length - depth);
    return;
  }
  while (depth < layers.length) window.history.pushState({ [STATE_KEY]: ++depth }, "");
}

/** After the current render: closing one step and opening another in the same tap changes nothing in the history. */
function schedule(): void {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(reconcile);
}

function handlePopState(): void {
  depth = readDepth();
  if (traversal) {
    // Our own history.go() after a step was closed with a button.
    clearTimeout(traversal);
    traversal = null;
  } else if (depth < layers.length) {
    layers.at(-1)?.onBack();
  }
  // A step that stayed open (it asked about unsaved input) gets its entry back; "forward" has nothing to reopen.
  schedule();
}

function start(): void {
  if (started) return;
  started = true;
  // After a reload the entries of the previous page are still there, with nothing open.
  depth = readDepth();
  window.history.scrollRestoration = "manual";
  window.addEventListener("popstate", handlePopState);
}

/** Opens a layer; the returned function closes it. */
export function addBackLayer(level: number, onBack: () => void): () => void {
  start();
  const layer = { level, onBack };
  const above = layers.findIndex((l) => l.level > level);
  layers.splice(above < 0 ? layers.length : above, 0, layer);
  schedule();
  return () => {
    layers.splice(layers.indexOf(layer), 1);
    schedule();
  };
}
