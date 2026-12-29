import { useLayoutEffect, useRef } from "react";
import { slideMark } from "@/utils/motion";

/** Moves the theme's mark of the chosen tab inside the returned box when `chosen` changes (ADR 138). `selector` finds the chosen tab. */
export function useMarkSlide<T extends HTMLElement>(chosen: string, selector: string, marker?: string) {
  const box = useRef<T>(null);
  const last = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const now = box.current?.querySelector<HTMLElement>(selector) ?? null;
    if (last.current?.isConnected) slideMark(last.current, now, box.current, marker ? now?.querySelector(marker) : null);
    last.current = now;
  }, [chosen, selector, marker]);
  return box;
}
