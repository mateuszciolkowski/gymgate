/**
 * Swipe-to-delete decisions (issue #146). The app ports this 1:1 (`mobile/src/domain/swipeDelete.ts`); both run the
 * cases in `shared/parity/swipeDelete.json`.
 */
/** Touches starting closer than this to the left screen edge belong to the drawer swipe. */
export const SWIPE_EDGE_GUARD = 40;
/** Movement (px) before the direction is decided. */
export const SWIPE_INTENT_SLOP = 10;
/** The horizontal travel must beat the vertical one by this factor, so vertical scrolling is never hijacked. */
export const SWIPE_HORIZONTAL_RATIO = 1.5;
/** A swipe deletes once the row has travelled this share of its width. */
export const SWIPE_DELETE_FRACTION = 0.4;

export type SwipeIntent = "ignored" | "undecided" | "horizontal" | "vertical";

export function swipeIntent(startX: number, dx: number, dy: number): SwipeIntent {
  if (startX < SWIPE_EDGE_GUARD) return "ignored";
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_INTENT_SLOP) return "undecided";
  return dx > 0 && dx >= Math.abs(dy) * SWIPE_HORIZONTAL_RATIO ? "horizontal" : "vertical";
}

export function swipeShouldDelete(dx: number, width: number): boolean {
  return width > 0 && dx >= width * SWIPE_DELETE_FRACTION;
}
