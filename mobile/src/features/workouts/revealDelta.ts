/** How far to scroll so a row at window `y` with height `h` ends `margin` above `visibleBottom`; 0 when it is already visible. */
export function revealDelta(y: number, h: number, visibleBottom: number, margin = 12): number {
  return Math.max(0, y + h + margin - visibleBottom);
}
