import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { swipeIntent, swipeShouldDelete, type SwipeIntent } from "@/utils/swipeDelete";

const SLIDE_OUT_MS = 150;

interface SwipeToDeleteProps {
  children: ReactNode;
  onDelete: () => void;
}

/** Swipe right past 40% of the width to delete (pointer events; vertical scroll and the drawer edge are left alone). */
export function SwipeToDelete({ children, onDelete }: SwipeToDeleteProps) {
  const ref = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const intent = useRef<SwipeIntent>("undecided");
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState(false);

  const reset = () => {
    start.current = null;
    intent.current = "undecided";
    setDx(0);
  };

  const onPointerDown = (e: ReactPointerEvent) => {
    // The innermost swipe row wins (a set inside a swipeable exercise card); typing in a field never starts a swipe.
    e.stopPropagation();
    if (leaving || (e.target as HTMLElement).closest("input, textarea, select")) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    intent.current = "undecided";
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const s = start.current;
    if (!s || leaving) return;
    const mx = e.clientX - s.x;
    const my = e.clientY - s.y;
    if (intent.current === "undecided") {
      intent.current = swipeIntent(s.x, mx, my);
      if (intent.current === "horizontal") ref.current?.setPointerCapture?.(s.id);
    }
    if (intent.current === "horizontal") setDx(Math.max(0, mx));
    else if (intent.current !== "undecided") start.current = null; // vertical scroll or drawer edge: not ours
  };

  const onPointerUp = () => {
    if (!start.current) return reset();
    const width = ref.current?.getBoundingClientRect().width ?? 0;
    if (intent.current === "horizontal" && swipeShouldDelete(dx, width)) {
      start.current = null;
      setLeaving(true);
      setDx(width);
      setTimeout(onDelete, SLIDE_OUT_MS);
    } else {
      reset();
    }
  };

  return (
    <div
      ref={ref}
      data-testid="swipe-row"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={reset}
      style={{
        touchAction: "pan-y",
        transform: dx ? `translateX(${dx}px)` : undefined,
        opacity: leaving ? 0 : 1,
        transition: dx === 0 || leaving ? `transform ${SLIDE_OUT_MS}ms ease-out, opacity ${SLIDE_OUT_MS}ms` : "none",
      }}
    >
      {children}
    </div>
  );
}
