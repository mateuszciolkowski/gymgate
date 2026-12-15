/**
 * Touch-target helpers (#168). Every interactive element must have a hit area
 * of at least 44x44 (iOS HIG). Controls that are visually smaller keep their
 * look and widen the hit area with `hitSlop` instead of growing.
 */
export const MIN_TOUCH = 44;

/** All sides: icon buttons and compact text buttons (visual size >= 24). */
export const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 } as const;

/** Top/bottom only: wide chips and segmented buttons that are already wide enough. */
export const HIT_SLOP_Y = { top: 10, bottom: 10 } as const;

/** Hit slop that lifts a `size` x `size` box to MIN_TOUCH (0 when already large enough). */
export function slopFor(size: number): number {
  return Math.max(0, Math.ceil((MIN_TOUCH - size) / 2));
}

type Slop = { top?: number; bottom?: number; left?: number; right?: number };

/** Effective touch box of a visual `width` x `height` with an optional hitSlop (number or per-side). */
export function touchBox(width: number, height: number, hitSlop?: number | Slop): { width: number; height: number } {
  const s: Slop = typeof hitSlop === "number" ? { top: hitSlop, bottom: hitSlop, left: hitSlop, right: hitSlop } : (hitSlop ?? {});
  return {
    width: width + (s.left ?? 0) + (s.right ?? 0),
    height: height + (s.top ?? 0) + (s.bottom ?? 0),
  };
}
