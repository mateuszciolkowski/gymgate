import { Component } from "react";
import { WIDE_QUERY } from "@/hooks/useWide";
import { EASE_OUT, motionOn, move } from "@/utils/motion";

interface Props {
  /** What is shown, as for `useViewScroll`. */
  view: string;
  depth: number;
}
interface Leaving {
  screen: Element;
  top: number;
}
const MS = 240;

/** Set when the browser already played its own "back" gesture, so ours would be the second one. */
let playedByBrowser = false;
if (typeof window !== "undefined")
  window.addEventListener(
    "popstate",
    (e) => {
      playedByBrowser = e.hasUAVisualTransition === true;
      setTimeout(() => (playedByBrowser = false), 100);
    },
    { capture: true },
  );

/**
 * A deeper screen comes from the right, back goes to the right (ADR 138). A tab keeps its short entrance. The old screen
 * is the very element React has just removed, shown again until the move ends; only a class can reach it before that.
 */
export class ScreenSlide extends Component<Props> {
  getSnapshotBeforeUpdate(prev: Props): Leaving | null {
    if (prev.view === this.props.view || prev.depth === this.props.depth || playedByBrowser || !motionOn()) return null;
    const main = document.querySelector("main");
    const screen = main?.querySelector(".screen-enter");
    return screen ? { screen, top: main!.scrollTop } : null;
  }

  componentDidUpdate(prev: Props, _: unknown, old: Leaving | null): void {
    const main = document.querySelector("main");
    const frame = main?.parentElement;
    if (!old || !main || !frame || old.screen.isConnected) return;
    const forward = this.props.depth > prev.depth;
    // The slide is the entrance.
    main.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    if (window.matchMedia?.(WIDE_QUERY).matches) {
      void move(main.querySelector(".screen-enter"), [{ opacity: 0, transform: `translateX(${forward ? 24 : -24}px)` }, { opacity: 1, transform: "none" }], MS);
      return;
    }
    const under = document.createElement("div");
    under.className = "gg-leaving gg-texture";
    under.setAttribute("aria-hidden", "true");
    under.inert = true;
    Object.assign(under.style, { top: `${main.offsetTop}px`, left: `${main.offsetLeft}px`, width: `${main.offsetWidth}px`, height: `${main.offsetHeight}px` });
    under.append(old.screen);
    if (forward) main.before(under);
    else main.after(under);
    under.scrollTop = old.top;
    main.classList.add("gg-arriving", "gg-texture");
    const run = (el: Element, from: string, to: string) => move(el, [{ transform: from }, { transform: to }], MS, { easing: EASE_OUT });
    const moves = forward ? [run(under, "none", "translateX(-22%)"), run(main, "translateX(100%)", "none")] : [run(under, "none", "translateX(100%)"), run(main, "translateX(-22%)", "none")];
    void Promise.all(moves).then(() => {
      under.remove();
      if (!frame.querySelector(".gg-leaving")) main.classList.remove("gg-arriving", "gg-texture");
    });
  }

  render() {
    return null;
  }
}
