import { useCallback, useEffect, useRef, useState } from "react";
import type { WorkoutItem } from "@/types/workout";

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

/** The items as the user sees them: the set whose delete is still in the undo window is already gone. */
export function withoutPendingSet(items: WorkoutItem[], pending: PendingSetDelete | null): WorkoutItem[] {
  if (!pending) return items;
  return items.map((item) =>
    item.id === pending.itemId ? { ...item, sets: item.sets.filter((s) => s.id !== pending.setId) } : item,
  );
}

/**
 * Completion gate (#188): checks the post-delete state, not the stored one, and only when it passes commits the pending
 * set delete (`flush`) so the delete is written before the completion. Returns the problem to show, or the items the
 * summary must be computed from.
 */
export function prepareCompletion(
  items: WorkoutItem[],
  pending: PendingSetDelete | null,
  flush: () => void,
): { ok: false; problem: string } | { ok: true; items: WorkoutItem[] } {
  const visible = withoutPendingSet(items, pending);
  if (visible.length === 0) return { ok: false, problem: "Dodaj przynajmniej jedno ćwiczenie przed zakończeniem treningu." };
  const empty = visible.find((item) => item.sets.length === 0);
  if (empty) return { ok: false, problem: `Ćwiczenie "${empty.exercise.name}" nie ma żadnych serii. Dodaj serię lub usuń to ćwiczenie.` };
  flush();
  return { ok: true, items: visible };
}
