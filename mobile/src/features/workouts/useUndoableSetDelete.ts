import { useCallback, useEffect, useRef, useState } from "react";
import { completionError } from "@/domain/validation";
import { planCompletion } from "@/domain/completionPlan";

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

  return { pending, request, undo, flush };
}

/** The items as the user sees them: the set whose delete is still in the undo window is already gone. */
export function withoutPendingSet<T extends { sets: { id: string }[] }>(items: T[], pendingSetId: string | null): T[] {
  if (!pendingSetId) return items;
  return items.map((it) => (it.sets.some((s) => s.id === pendingSetId) ? { ...it, sets: it.sets.filter((s) => s.id !== pendingSetId) } : it));
}

/**
 * Completion gate (#188): checks the post-delete state, not the stored one, and only when it passes commits the pending
 * set delete (`flush`) so the delete is written before the completion. Returns the problem to show, or the items the
 * summary must be computed from. `empty` (#202) is non-empty when the only problem is exercises without sets while
 * others have sets: the screen then offers to remove them (nothing is flushed until it does).
 */
export function prepareCompletion<T extends { id: string; sets: { id: string }[]; exercise: { name: string } }>(
  items: T[],
  pendingSetId: string | null,
  flush: () => void,
): { ok: false; problem: string; empty: { id: string; name: string }[] } | { ok: true; items: T[] } {
  const visible = withoutPendingSet(items, pendingSetId);
  const problem = completionError({ items: visible });
  if (problem) {
    const plan = planCompletion(visible.map((i) => ({ id: i.id, name: i.exercise.name, sets: i.sets.length })));
    const empty = plan.kind === "empty-exercises" ? plan.emptyItemIds.map((id, n) => ({ id, name: plan.names[n] })) : [];
    return { ok: false, problem, empty };
  }
  flush();
  return { ok: true, items: visible };
}
