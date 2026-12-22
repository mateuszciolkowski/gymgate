import { useEffect, useSyncExternalStore } from "react";

/** iOS shows no new window while another is open or fading out, and never tries again: one that opens by itself has to wait. */
const FADE_MS = 400;
let open = 0;
const listeners = new Set<() => void>();
const change = (by: number) => {
  open += by;
  listeners.forEach((l) => l());
};

/** Every native window (`Modal`) reports itself here. */
export function useReportWindow(isOpen: boolean): void {
  useEffect(() => {
    if (!isOpen) return;
    change(1);
    return () => void setTimeout(() => change(-1), FADE_MS);
  }, [isOpen]);
}

export const useAnyWindowOpen = (): boolean =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => open > 0,
  );
