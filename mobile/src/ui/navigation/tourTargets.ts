import { useEffect, type ComponentRef } from "react";
import type { GestureResponderEvent, View } from "react-native";
import type { TourStepId } from "@/domain/tour";

/** What the guide needs from a marked view. */
export type TourNode = Pick<ComponentRef<typeof View>, "measureInWindow">;

const nodes = new Map<TourStepId, Set<TourNode>>();
const listeners = new Set<(id: TourStepId) => void>();
const props = new Map<TourStepId, ReturnType<typeof create>>();

const create = (id: TourStepId) => ({
  ref: (node: TourNode | null) => {
    if (!node) return;
    const set = nodes.get(id) ?? new Set<TourNode>();
    nodes.set(id, set.add(node));
    return () => void set.delete(node);
  },
  collapsable: false,
  onTouchEnd: (_: GestureResponderEvent) => listeners.forEach((l) => l(id)),
});

/** Props that mark a view as the button the guide points at (ADR 100, `data-tour` in the PWA). Always the same object, so the ref stays put. */
export function tourTarget(id: TourStepId): ReturnType<typeof create> {
  const known = props.get(id) ?? create(id);
  props.set(id, known);
  return known;
}

/** The marked view on the screen; the first one when there are more. */
export const tourNode = (id: TourStepId): TourNode | undefined => nodes.get(id)?.values().next().value;

const presses = new Map<TourStepId, () => void>();

/** What "Dalej" does for the user on a button that only shows something. */
export function useTourPress(id: TourStepId, press: (() => void) | null): void {
  useEffect(() => {
    if (!press) return;
    presses.set(id, press);
    return () => {
      if (presses.get(id) === press) presses.delete(id);
    };
  });
}
export const pressTourTarget = (id: TourStepId): void => presses.get(id)?.();

const reveals = new Map<TourStepId, () => void>();

/** How to scroll to a marked button that may lie below the screen. */
export function useTourReveal(id: TourStepId, reveal: () => void): void {
  useEffect(() => {
    reveals.set(id, reveal);
    return () => {
      if (reveals.get(id) === reveal) reveals.delete(id);
    };
  });
}
export const revealTourTarget = (id: TourStepId): void => reveals.get(id)?.();

/** Tells about each touch of a marked button. */
export function onTourTargetUsed(listener: (id: TourStepId) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
