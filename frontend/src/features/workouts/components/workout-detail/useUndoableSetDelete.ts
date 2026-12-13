import { useCallback, useEffect, useRef, useState } from "react";
import type { WorkoutItem } from "@/types/workout";
import { planCompletion } from "@/utils/completionPlan";

/** How long "Cofnij" stays available after a swipe-delete. */
export const UNDO_DELAY_MS = 5000;

/** A set, or the whole exercise when `setId` is null (swipe on the card, ADR 014), waiting for its undo window. */
export interface PendingSetDelete {
  itemId: string;
  setId: string | null;
}

/**
 * Deferred set delete with undo (#146): `request` hides the set at once and starts the timer; `commit` (the real
 * delete) runs when the timer ends, when another delete replaces it or when the screen goes away. `undo` writes nothing.
 */
export function useUndoableSetDelete(commit: (itemId: string, setId: string | null) => void, delayMs = UNDO_DELAY_MS) {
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
    (itemId: string, setId: string | null) => {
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

  // Hiding the page (tab switch, closing the PWA, screen off) commits at once: a reload or kill never unmounts, so the
  // delete would come back.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [flush]);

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

/** The items as the user sees them: the set or exercise whose delete is still in the undo window is already gone. */
export function withoutPendingSet(items: WorkoutItem[], pending: PendingSetDelete | null): WorkoutItem[] {
  if (!pending) return items;
  // The pending ids may be temp ids that sync has swapped since; clientId keeps the temp id (#223).
  const is = (row: { id: string; clientId?: string | null }, id: string | null) => row.id === id || row.clientId === id;
  if (pending.setId === null) return items.filter((item) => !is(item, pending.itemId));
  return items.map((item) =>
    is(item, pending.itemId) ? { ...item, sets: item.sets.filter((s) => !is(s, pending.setId)) } : item,
  );
}

/**
 * Completion gate (#188): checks the post-delete state, not the stored one, and only when it passes commits the pending
 * set delete (`flush`) so the delete is written before the completion. Returns the problem to show, or the items the
 * summary must be computed from. `empty` (#202) is non-empty when the only problem is exercises without sets while
 * others have sets: the screen then offers to remove them (nothing is flushed until it does).
 */
export function prepareCompletion(
  items: WorkoutItem[],
  pending: PendingSetDelete | null,
  flush: () => void,
): { ok: false; problem: string; empty: { id: string; name: string }[] } | { ok: true; items: WorkoutItem[] } {
  const visible = withoutPendingSet(items, pending);
  const plan = planCompletion(visible.map((i) => ({ id: i.id, name: i.exercise.name, sets: i.sets.length })));
  if (plan.kind === "no-exercises") {
    return { ok: false, problem: "Dodaj przynajmniej jedno ćwiczenie przed zakończeniem treningu.", empty: [] };
  }
  if (plan.kind !== "ready") {
    const first = visible.find((item) => item.sets.length === 0)!;
    return {
      ok: false,
      problem: `Ćwiczenie "${first.exercise.name}" nie ma żadnych serii. Dodaj serię lub usuń to ćwiczenie.`,
      empty: plan.emptyItemIds.map((id, n) => ({ id, name: plan.names[n] })),
    };
  }
  flush();
  return { ok: true, items: visible };
}
