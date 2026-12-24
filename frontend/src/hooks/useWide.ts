import { useSyncExternalStore } from "react";

/** The computer layout (ADR 095): the same width as the `wide:` variant in index.css. */
export const WIDE_QUERY = "(min-width: 1024px)";

const query = () => window.matchMedia?.(WIDE_QUERY);

function subscribe(onChange: () => void): () => void {
  const q = query();
  q?.addEventListener?.("change", onChange);
  return () => q?.removeEventListener?.("change", onChange);
}

/** True on a computer screen, where screens show their parts side by side. Follows the window while it is resized. */
export const useWide = (): boolean => useSyncExternalStore(subscribe, () => query()?.matches ?? false, () => false);
