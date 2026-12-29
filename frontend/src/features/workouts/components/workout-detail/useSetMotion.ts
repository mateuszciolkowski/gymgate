import { useLayoutEffect, useRef, type RefObject } from "react";
import { bounceIn, fadeIn, glow, leaveBehind, move, shine, slideIn } from "@/utils/motion";

interface Row {
  el: HTMLElement;
  top: number;
  height: number;
}

/**
 * The rows of sets (ADR 138): a set added by a tap comes in with its tick, a deleted one leaves to the right while the rest
 * close the gap, and "Cofnij" brings it back. `list` has one child per set, in the order of `keys`. Rows already there on
 * the first render, or arriving with a sync, stay still.
 */
export function useSetMotion(list: RefObject<HTMLElement | null>, keys: string[], addedByTap: () => boolean) {
  const rows = useRef(new Map<string, Row>());
  const seen = useRef(new Set(keys));
  const shown = useRef(keys);
  const byTap = useRef(addedByTap);
  useLayoutEffect(() => {
    byTap.current = addedByTap;
  });
  const measure = () => {
    const children = list.current?.children;
    rows.current = new Map(
      shown.current.flatMap((key, i) => {
        const el = children?.[i] as HTMLElement | undefined;
        return el ? [[key, { el, top: el.offsetTop, height: el.offsetHeight }] as const] : [];
      }),
    );
  };
  const id = keys.join();
  useLayoutEffect(() => {
    const before = shown.current;
    const old = rows.current;
    shown.current = id ? id.split(",") : [];
    measure();
    const added = shown.current.filter((k) => !before.includes(k));
    const gone = before.filter((k) => !shown.current.includes(k));
    if (list.current && added.length === 1 && gone.length === 0) {
      const row = rows.current.get(added[0]!)?.el;
      if (seen.current.has(added[0]!)) {
        void fadeIn(row, 160);
        void slideIn(row, "translateX(60%)", 240);
        shift(old, rows.current);
      } else if (byTap.current() && row) {
        void move(row, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], 220);
        glow(row);
        bounceIn(row.querySelector(".gg-set-row > svg"), 0.2, 300, 70);
        const record = row.querySelector("[data-record]");
        bounceIn(record, 0.2, 400, 180);
        shine(record, 480);
      }
    } else if (list.current && gone.length === 1 && added.length === 0) {
      const row = old.get(gone[0]!);
      // A swiped row has closed its own gap.
      if (row && row.height > 8) {
        leaveBehind(
          row.el,
          (copy) => {
            Object.assign(copy.style, { position: "absolute", left: "0", right: "0", top: `${row.top}px`, height: `${row.height}px` });
            return move(copy, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(60%)" }], 200);
          },
          list.current,
        );
        shift(old, rows.current);
      }
    }
    shown.current.forEach((k) => seen.current.add(k));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `id` is the list of keys
  }, [id]);
  /** Call right before a delete: a swipe moves the rows without a render. */
  return measure;
}

function shift(old: Map<string, Row>, now: Map<string, Row>): void {
  for (const [key, row] of now) {
    const dy = (old.get(key)?.top ?? row.top) - row.top;
    if (Math.abs(dy) > 1) void slideIn(row.el, `translateY(${dy}px)`, 260);
  }
}
