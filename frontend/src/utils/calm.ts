/**
 * Whether the phone should be left alone: it saves energy or cannot keep up, so nothing is animated (ADR 161).
 * A page is not told about Low Power Mode, but Safari then draws 30 frames a second instead of 60, and that can be counted.
 * An overloaded phone looks the same, and there still screens are the better choice too.
 */
const KEY = "gg-calm";
const FRAMES = 16;
/** Milliseconds between frames: 60 a second is 17, 30 a second is 33. In between nothing changes. */
const SLOW = 28;
const FAST = 22;
const AGAIN_MS = 60_000;

let calm = false;
export const isCalm = (): boolean => calm;

function set(on: boolean): void {
  calm = on;
  document.documentElement.toggleAttribute("data-calm", on);
  try {
    if (on) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Without storage the next start counts from the beginning.
  }
}

/** One long task makes a few frames late, saving energy makes all of them late: the quicker quarter tells them apart. */
export function judge(gaps: readonly number[], now: boolean): boolean {
  const quick = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 4)] ?? 0;
  return quick >= SLOW ? true : quick <= FAST ? false : now;
}

let counting = false;
function count(): void {
  if (counting || document.hidden) return;
  counting = true;
  const gaps: number[] = [];
  let last: number | null = null;
  const frame = (at: number) => {
    if (last !== null) gaps.push(at - last);
    last = at;
    // Out of sight the browser stops drawing, which says nothing about the phone.
    if (document.hidden) counting = false;
    else if (gaps.length < FRAMES) requestAnimationFrame(frame);
    else {
      counting = false;
      const next = judge(gaps, calm);
      if (next !== calm) set(next);
    }
  };
  requestAnimationFrame(frame);
}

/** Starts with what was true last time, then counts at the start, on every return to the app and once a minute. */
export function watchCalm(): void {
  try {
    if (localStorage.getItem(KEY)) set(true);
  } catch {
    // No storage: not calm until counted.
  }
  setTimeout(count, 1500);
  document.addEventListener("visibilitychange", () => setTimeout(count, 600));
  setInterval(count, AGAIN_MS);
}
