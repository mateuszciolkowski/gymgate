import { useCallback, useEffect, useRef, useState } from "react";

/** How long "Cofnij" stays available after a swipe-delete. */
export const UNDO_DELAY_MS = 5000;

export interface PendingSetDelete {
  itemId: string;
  setId: string;
}

/**
 * Deferred set delete with undo (#146): `request` hides the set at once and starts the timer; `commit` (the real
 * delete) runs when the timer ends, when another delete replaces it or when the screen goes away. `undo` writes nothing.
 */
export function useUndoableSetDelete(commit: (itemId: string, setId: string) => void, delayMs = UNDO_DELAY_MS) {
  const [pending, setPending] = useState<PendingSetDelete | null>(null);
  const pendingRef = useRef<PendingSetDelete | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const commitRef = useRef(commit);
  useEffect(() => {
    commitRef.current = commit;
  });

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const p = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    if (p) commitRef.current(p.itemId, p.setId);
  }, []);

  const request = useCallback(
    (itemId: string, setId: string) => {
      flush();
      const p = { itemId, setId };
      pendingRef.current = p;
      setPending(p);
      timer.current = setTimeout(flush, delayMs);
    },
    [flush, delayMs],
  );

  const undo = useCallback(() => {
    clearTimeout(timer.current);
    pendingRef.current = null;
    setPending(null);
  }, []);

  // Leaving the screen keeps the user's intent: the delete is not lost.
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      const p = pendingRef.current;
      pendingRef.current = null;
      if (p) commitRef.current(p.itemId, p.setId);
    },
    [],
  );

  return { pending, request, undo, flush };
}
