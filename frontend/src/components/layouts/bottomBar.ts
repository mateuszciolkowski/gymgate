/**
 * Room the floating bottom bar (tab bar or the workout action bar) takes over the content: 0.5rem above it, a ~62px
 * pill and max(1rem, safe-area inset) under it, plus a little air. Used as both the padding and the scroll padding of
 * the content, so the last element and anything focused or scrolled into view stay above the bar (#345).
 */
export const BOTTOM_BAR_SPACE = "calc(5rem + max(1rem, env(safe-area-inset-bottom, 0px)))";

/** Marks a bar laid over the content: a wheel over it scrolls the content (see MainLayout). */
export const FORWARD_WHEEL_ATTR = "data-forward-wheel";
