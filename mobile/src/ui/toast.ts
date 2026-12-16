// Same in the PWA (frontend/src/utils/toast.ts).
export interface ToastAction {
  label: string;
  onPress: () => void;
}
export interface Toast {
  message: string;
  action?: ToastAction;
}
type Listener = (toast: Toast | null) => void;

const HIDE_AFTER_MS = 4000;
/** A toast with a button stays longer, so there is time to reach it. */
const HIDE_ACTION_AFTER_MS = 8000;
export const RETRY_LABEL = "Ponów";
let listener: Listener | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * Non-blocking message at the bottom of the screen, hidden after 4 s (#208). Replaces alert() for errors that need no decision.
 * `action` adds a button (e.g. "Ponów" for an online-only action that failed); pressing it hides the toast and runs it.
 */
export function showToast(message: string, action?: ToastAction): void {
  clearTimeout(timer);
  listener?.({ message, action });
  timer = setTimeout(hideToast, action ? HIDE_ACTION_AFTER_MS : HIDE_AFTER_MS);
}

/** Toast with "Ponów" that runs `retry` again: for online-only actions, never for writes the offline queue retries itself. */
export function showRetryToast(message: string, retry: () => void): void {
  showToast(message, { label: RETRY_LABEL, onPress: retry });
}

export function hideToast(): void {
  clearTimeout(timer);
  listener?.(null);
}

/** The one ToastHost subscribes here; tests can subscribe too. */
export function subscribeToast(next: Listener): () => void {
  listener = next;
  return () => {
    if (listener === next) listener = null;
  };
}
