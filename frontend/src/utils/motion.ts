/**
 * The app's motion (ADR 138): one place for curves and helpers. Only transform and opacity move, nothing waits for an
 * animation, and with "reduce motion" on (or without the Web Animations API, as in tests) nothing runs at all.
 */
export const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
/** A small overshoot; browsers without `linear()` get a curve close to it. */
const SPRING_CURVE = "linear(0, 0.22 8%, 0.62 18%, 0.92 28%, 1.045 38%, 1.06 46%, 1.03 58%, 1.004 72%, 0.997 84%, 1)";
let springCurve: string | null = null;
export const spring = (): string => (springCurve ??= CSS.supports("transition-timing-function", SPRING_CURVE) ? SPRING_CURVE : "cubic-bezier(0.3, 1.35, 0.5, 1)");

export const motionOn = (): boolean =>
  typeof Element !== "undefined" && typeof Element.prototype.animate === "function" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches !== true;

interface Options {
  delay?: number;
  easing?: string;
  pseudo?: string;
}

/** Runs the frames; resolves when they end or are cancelled, at once when motion is off. */
export async function move(el: Element | null | undefined, frames: Keyframe[], duration: number, { delay = 0, easing = EASE_OUT, pseudo }: Options = {}): Promise<void> {
  if (!el || !motionOn()) return;
  await el.animate(frames, { duration, delay, easing, fill: "backwards", ...(pseudo && { pseudoElement: pseudo }) }).finished.catch(() => undefined);
}

const REST = { transform: "none" };
export const fadeIn = (el: Element | null | undefined, ms: number, delay = 0) => move(el, [{ opacity: 0 }, { opacity: 1 }], ms, { delay, easing: "ease-out" });
export const slideIn = (el: Element | null | undefined, from: string, ms: number, delay = 0) => move(el, [{ transform: from }, REST], ms, { delay });
export const springIn = (el: Element | null | undefined, from: string, ms: number, delay = 0) => {
  if (motionOn()) void move(el, [{ transform: from }, REST], ms, { delay, easing: spring() });
};
/** Grows with a small overshoot, e.g. a tick. */
export const bounceIn = (el: Element | null | undefined, from: number, ms: number, delay = 0) => {
  void fadeIn(el, 90, delay);
  springIn(el, `scale(${from})`, ms, delay);
};

/** An element that is only drawn: React and screen readers do not know it. The caller moves it, then it is removed. */
function overlay(host: Element, className: string, frames: Keyframe[], ms: number, options?: Options): void {
  if (!motionOn()) return;
  const el = document.createElement("i");
  el.className = className;
  el.setAttribute("aria-hidden", "true");
  host.append(el);
  void move(el, frames, ms, options).then(() => el.remove());
}
/** A wash of the accent that fades; `host` is positioned. */
export const glow = (host: Element | null | undefined) => host && overlay(host, "gg-glow", [{ opacity: 0.2 }, { opacity: 0 }], 520, { easing: "ease-out" });
/** A light passing once over `host`, which is positioned and clips. */
export const shine = (host: Element | null | undefined, delay = 0) =>
  host && overlay(host, "gg-shine", [{ transform: "translateX(-110%)" }, { transform: "translateX(110%)" }], 520, { delay, easing: "ease-in-out" });

/** The old value leaves the way the new one comes: up for more, down for less. The parent is `.gg-roll`. */
export function rollValue(el: HTMLElement | null, old: string, up: boolean, ms: number): void {
  const host = el?.parentElement;
  if (!el || !host || !motionOn()) return;
  host.querySelectorAll(".gg-roll-old").forEach((x) => x.remove());
  const { font, color, textAlign, letterSpacing } = getComputedStyle(el);
  const ghost = document.createElement("span");
  ghost.className = "gg-roll-old";
  ghost.setAttribute("aria-hidden", "true");
  ghost.textContent = old;
  Object.assign(ghost.style, { left: `${el.offsetLeft}px`, top: `${el.offsetTop}px`, width: `${el.offsetWidth}px`, height: `${el.offsetHeight}px`, font, color, textAlign, letterSpacing, lineHeight: `${el.offsetHeight}px` });
  host.append(ghost);
  const y = up ? 70 : -70;
  void move(ghost, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateY(${-y}%)` }], ms).then(() => ghost.remove());
  void move(el, [{ opacity: 0, transform: `translateY(${y}%)` }, { opacity: 1, transform: "none" }], ms);
}

/**
 * The mark of the chosen tab travels from the old one. Whatever the theme draws moves: a filled button (its own background,
 * border and shadow are borrowed for the trip) or a dot, line or plate made of a pseudo-element of `marker`.
 */
export function slideMark(from: Element | null | undefined, to: HTMLElement | null | undefined, box: HTMLElement | null | undefined, marker?: Element | null): void {
  if (!from || !to || !box || from === to || !motionOn()) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const dx = a.left + a.width / 2 - (b.left + b.width / 2);
  for (const el of new Set([to, marker ?? to]))
    for (const pseudo of ["::before", "::after"])
      if (!["none", "normal"].includes(getComputedStyle(el, pseudo).content)) void move(el, [{ transform: `translateX(${dx}px)` }, REST], 340, { easing: spring(), pseudo });

  const look = getComputedStyle(to);
  if (look.backgroundColor === "rgba(0, 0, 0, 0)" && look.boxShadow === "none") return;
  const host = box.getBoundingClientRect();
  const mark = document.createElement("i");
  mark.className = "gg-mark";
  mark.setAttribute("aria-hidden", "true");
  Object.assign(mark.style, {
    left: `${b.left - host.left - box.clientLeft + box.scrollLeft}px`,
    top: `${b.top - host.top - box.clientTop}px`,
    width: `${b.width}px`,
    height: `${b.height}px`,
    background: look.background,
    borderRadius: look.borderRadius,
    boxShadow: look.boxShadow,
  });
  box.append(mark);
  const bare = { backgroundColor: "transparent", backgroundImage: "none", boxShadow: "none" };
  const hide = to.animate([bare, bare], { duration: 340 });
  void move(mark, [{ transform: `translateX(${dx}px) scaleX(${a.width / b.width})` }, REST], 340, { easing: spring() }).then(() => {
    hide.cancel();
    mark.remove();
  });
}

/** A copy of something React has just removed, played out over the page. */
export function leaveBehind(el: HTMLElement, play: (copy: HTMLElement) => Promise<unknown>, host: Element = document.body): void {
  if (!motionOn()) return;
  const copy = el.cloneNode(true) as HTMLElement;
  // Typed values and scroll positions are not part of a clone; ids and roles must not appear twice.
  const inputs = el.querySelectorAll<HTMLInputElement>("input, textarea, select");
  copy.querySelectorAll<HTMLInputElement>("input, textarea, select").forEach((x, i) => (x.value = inputs[i]!.value));
  for (const x of [copy, ...copy.querySelectorAll("*")]) for (const name of ["id", "role", "data-testid", "name"]) x.removeAttribute(name);
  copy.setAttribute("aria-hidden", "true");
  copy.inert = true;
  copy.style.pointerEvents = "none";
  host.append(copy);
  void play(copy).then(() => copy.remove());
}
