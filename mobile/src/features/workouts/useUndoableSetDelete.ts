import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { completionError } from "@/domain/validation";
import { planCompletion } from "@/domain/completionPlan";

/** How long "Cofnij" stays available after a swipe-delete. */
export const UNDO_DELAY_MS = 5000;

/** A set, or a whole exercise of the workout (`item`, ADR 014), waiting for its undo window to end. */
export interface PendingDelete {
  id: string;
  item?: boolean;
}

/**
 * Deferred delete with undo (PWA `useUndoableSetDelete`, #146): `request` hides the set or exercise at once and starts
 * the timer; `commit` (the real delete, a repository call through `useAction`) runs when the timer ends, when another
 * delete replaces it or when the screen goes away. `undo` writes nothing.
 */
export function useUndoableSetDelete(commit: (pending: PendingDelete) => void, delayMs = UNDO_DELAY_MS) {
  const [pending, setPending] = useState<PendingDelete | null>(null);
  const pendingRef = useRef<PendingDelete | null>(null);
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
    if (p) commitRef.current(p);
  }, []);

  const request = useCallback(
    (p: PendingDelete) => {
      flush();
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

  // Going to the background commits at once: timers pause there and a killed app never unmounts, so the delete would
  // come back (PWA: visibilitychange).
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") flush();
    });
    return () => sub.remove();
  }, [flush]);

  // Leaving the screen keeps the user's intent: the delete is not lost.
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      const p = pendingRef.current;
      pendingRef.current = null;
      if (p) commitRef.current(p);
    },
    [],
  );

  return { pending, request, undo, flush };
}

/** The items as the user sees them: the set or exercise whose delete is still in the undo window is already gone. */
export function withoutPendingSet<T extends { id: string; sets: { id: string }[] }>(items: T[], pending: PendingDelete | null): T[] {
  if (!pending) return items;
  if (pending.item) return items.filter((it) => it.id !== pending.id);
  return items.map((it) => (it.sets.some((s) => s.id === pending.id) ? { ...it, sets: it.sets.filter((s) => s.id !== pending.id) } : it));
}

/**
 * Completion gate (#188): checks the post-delete state, not the stored one, and only when it passes commits the pending
 * set delete (`flush`) so the delete is written before the completion. Returns the problem to show, or the items the
 * summary must be computed from. `empty` (#202) is non-empty when the only problem is exercises without sets while
 * others have sets: the screen then offers to remove them (nothing is flushed until it does).
 */
export function prepareCompletion<T extends { id: string; sets: { id: string }[]; exercise: { name: string } }>(
  items: T[],
  pending: PendingDelete | null,
  flush: () => void,
): { ok: false; problem: string; empty: { id: string; name: string }[] } | { ok: true; items: T[] } {
  const visible = withoutPendingSet(items, pending);
  const problem = completionError({ items: visible });
  if (problem) {
    const plan = planCompletion(visible.map((i) => ({ id: i.id, name: i.exercise.name, sets: i.sets.length })));
    const empty = plan.kind === "empty-exercises" ? plan.emptyItemIds.map((id, n) => ({ id, name: plan.names[n] })) : [];
    return { ok: false, problem, empty };
  }
  flush();
  return { ok: true, items: visible };
}
