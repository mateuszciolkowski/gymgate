/**
 * Space under a floating bottom bar. The iPhone inset (34px) is 14px more than the home indicator needs, and with the
 * whole of it the bar stood too high (#722).
 */
export const BOTTOM_BAR_GAP = "max(0.5rem, calc(env(safe-area-inset-bottom, 0px) - 14px))";

/**
 * Room the floating bottom bar (tab bar or the workout action bar) takes over the content: 0.5rem above it, a ~62px
 * pill and BOTTOM_BAR_GAP under it, plus a little air. Used as both the padding and the scroll padding of
 * the content, so the last element and anything focused or scrolled into view stay above the bar (#345).
 */
export const BOTTOM_BAR_SPACE = `calc(5rem + ${BOTTOM_BAR_GAP})`;

/** Marks a bar laid over the content: a wheel over it scrolls the content (see MainLayout). */
export const FORWARD_WHEEL_ATTR = "data-forward-wheel";
