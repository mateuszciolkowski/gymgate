import { useRef } from "react";

/**
 * Opens the next window only once this one is gone: iOS cannot present it during the fade-out. Pass `onDismiss` to the
 * closing `Modal`; Android never calls it, so the next window opens after 400 ms at the latest.
 */
export function useOpenAfterClose(close: () => void) {
  const pendingOpen = useRef<(() => void) | null>(null);
  const onDismiss = () => {
    const open = pendingOpen.current;
    pendingOpen.current = null;
    open?.();
  };
  const openAfterClose = (open: () => void) => {
    pendingOpen.current = open;
    close();
    setTimeout(onDismiss, 400);
  };
  return { openAfterClose, onDismiss };
}
