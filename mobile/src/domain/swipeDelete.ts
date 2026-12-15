/**
 * Swipe-to-delete decisions, ported 1:1 from the PWA (`frontend/src/utils/swipeDelete.ts`); both run the cases in
 * `shared/parity/swipeDelete.json`. Called from gesture worklets, hence the directives.
 */
/** Touches starting closer than this to the left screen edge belong to the drawer swipe. */
export const SWIPE_EDGE_GUARD = 40;
/** Movement (px) before the direction is decided. */
export const SWIPE_INTENT_SLOP = 10;
/** The horizontal travel must beat the vertical one by this factor, so vertical scrolling is never hijacked. */
export const SWIPE_HORIZONTAL_RATIO = 1.5;
/** Width (px) of the red delete button a partial swipe uncovers and leaves open (ADR 015). */
export const SWIPE_ACTION_WIDTH = 80;
/** Space between the delete button and the moved row, px. */
export const SWIPE_GAP = 8;
/** A swipe past this share of the row's width deletes without the button (full swipe, ADR 015). */
export const SWIPE_DELETE_FRACTION = 0.6;

/** Slide-out and height-collapse durations (ms) of a deleted row. */
export const SWIPE_OUT_MS = 200;
export const SWIPE_COLLAPSE_MS = 200;

export type SwipeIntent = "ignored" | "undecided" | "horizontal" | "vertical";
export type SwipeRelease = "close" | "open" | "delete";

/** Whose move this is. An open row (button showing) also takes a leftward drag, to close it. */
export function swipeIntent(startX: number, dx: number, dy: number, open = false): SwipeIntent {
  "worklet";
  if (startX < SWIPE_EDGE_GUARD) return "ignored";
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_INTENT_SLOP) return "undecided";
  const x = open ? Math.abs(dx) : dx;
  return x > 0 && x >= Math.abs(dy) * SWIPE_HORIZONTAL_RATIO ? "horizontal" : "vertical";
}

/** Where the row settles when let go at `dx` (total offset from closed): back, open on the button, or deleted. */
export function swipeRelease(dx: number, width: number): SwipeRelease {
  "worklet";
  if (width <= 0) return "close";
  if (dx >= width * SWIPE_DELETE_FRACTION) return "delete";
  return dx >= SWIPE_ACTION_WIDTH / 2 ? "open" : "close";
}
