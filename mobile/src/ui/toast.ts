// Same in the PWA (frontend/src/utils/toast.ts).
type Listener = (message: string | null) => void;

const HIDE_AFTER_MS = 4000;
let listener: Listener | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Non-blocking message at the bottom of the screen, hidden after 4 s (#208). Replaces alert() for errors that need no decision. */
export function showToast(message: string): void {
  clearTimeout(timer);
  listener?.(message);
  timer = setTimeout(() => listener?.(null), HIDE_AFTER_MS);
}

/** The one ToastHost subscribes here; tests can subscribe too. */
export function subscribeToast(next: Listener): () => void {
  listener = next;
  return () => {
    if (listener === next) listener = null;
  };
}
