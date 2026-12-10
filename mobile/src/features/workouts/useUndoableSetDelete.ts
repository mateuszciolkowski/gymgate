import { useCallback, useEffect, useRef, useState } from "react";

/** How long "Cofnij" stays available after a swipe-delete. */
export const UNDO_DELAY_MS = 5000;

/**
 * Deferred set delete with undo (PWA `useUndoableSetDelete`, #146): `request` hides the set at once and starts the
 * timer; `commit` (the real delete, a repository call through `useAction`) runs when the timer ends, when another delete
 * replaces it or when the screen goes away. `undo` writes nothing.
 */
export function useUndoableSetDelete(commit: (setId: string) => void, delayMs = UNDO_DELAY_MS) {
  const [pending, setPending] = useState<string | null>(null);
  const pendingRef = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const commitRef = useRef(commit);
  useEffect(() => {
    commitRef.current = commit;
  });

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const id = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    if (id) commitRef.current(id);
  }, []);

  const request = useCallback(
    (setId: string) => {
      flush();
      pendingRef.current = setId;
      setPending(setId);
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
      const id = pendingRef.current;
      pendingRef.current = null;
      if (id) commitRef.current(id);
    },
    [],
  );

  return { pending, request, undo };
}
