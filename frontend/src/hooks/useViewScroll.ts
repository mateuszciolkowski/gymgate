import { useEffect, useLayoutEffect, useRef } from "react";

/** The only element that scrolls is MainLayout's <main>. */
const scroller = () => document.querySelector("main");

/**
 * A view opened forward starts at its top; going back (a smaller `depth`) returns to the place it was left at.
 * `view` names what is shown, e.g. the screen and the id of its record.
 */
export function useViewScroll(view: string, depth: number): void {
  const saved = useRef(new Map<string, number>());
  const last = useRef(0);
  const shown = useRef({ view, depth });

  // The position is recorded while scrolling: by the time a new view is committed the browser may have clamped it.
  useEffect(() => {
    const main = scroller();
    if (!main) return;
    const record = () => void (last.current = main.scrollTop);
    record();
    main.addEventListener("scroll", record, { passive: true });
    return () => main.removeEventListener("scroll", record);
  }, []);

  useLayoutEffect(() => {
    const from = shown.current;
    if (from.view === view) return;
    saved.current.set(from.view, last.current);
    shown.current = { view, depth };
    const top = depth < from.depth ? (saved.current.get(view) ?? 0) : 0;
    const main = scroller();
    if (main) main.scrollTop = top;
    last.current = top;
  }, [view, depth]);
}
