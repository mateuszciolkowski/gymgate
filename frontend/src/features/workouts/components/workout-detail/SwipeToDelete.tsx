import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import {
  SWIPE_ACTION_WIDTH,
  SWIPE_COLLAPSE_MS,
  SWIPE_GAP,
  SWIPE_INTENT_SLOP,
  SWIPE_OUT_MS,
  swipeIntent,
  swipeRelease,
  type SwipeIntent,
} from "@/utils/swipeDelete";

/** Snap open/back duration, ms. */
const SWIPE_SETTLE_MS = 280;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

// One row open at a time, as in iOS lists: opening another closes this one.
let closeOpenRow: (() => void) | null = null;

interface SwipeToDeleteProps {
  children: ReactNode;
  onDelete: () => void;
  /** No swipe (an expanded exercise card, whose sets swipe instead). */
  disabled?: boolean;
}

/**
 * Swipe right to uncover a red delete button that stays open; tapping it, or swiping past 60% of the width, deletes
 * (ADR 015). Pointer events; vertical scroll and the drawer edge are left alone.
 */
export function SwipeToDelete({ children, onDelete, disabled = false }: SwipeToDeleteProps) {
  const ref = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const intent = useRef<SwipeIntent>("undecided");
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [phase, setPhase] = useState<"idle" | "out" | "collapse">("idle");
  const [height, setHeight] = useState<number | null>(null);
  const open = phase === "idle" && !dragging && dx === SWIPE_ACTION_WIDTH;

  useEffect(() => {
    if (!open) return;
    const close = () => setDx(0);
    closeOpenRow?.();
    closeOpenRow = close;
    const outside = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", outside, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      if (closeOpenRow === close) closeOpenRow = null;
    };
  }, [open]);

  // The delete waits for the slide-out and collapse; leaving the screen meanwhile must neither lose it nor run the
  // timers later against an unmounted row.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingDelete = useRef<(() => void) | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      const run = pendingDelete.current;
      pendingDelete.current = null;
      run?.();
    },
    [],
  );

  const remove = () => {
    const el = ref.current;
    start.current = null;
    setDragging(false);
    setHeight(el?.offsetHeight ?? 0);
    setPhase("out");
    setDx(el?.getBoundingClientRect().width ?? 0);
    pendingDelete.current = onDelete;
    timer.current = setTimeout(() => {
      setPhase("collapse");
      timer.current = setTimeout(() => {
        timer.current = null;
        pendingDelete.current = null;
        onDelete();
        setPhase("idle");
        setHeight(null);
        setDx(0);
      }, SWIPE_COLLAPSE_MS);
    }, SWIPE_OUT_MS);
  };

  const onPointerDown = (e: ReactPointerEvent) => {
    // The innermost swipe row wins (a set inside a swipeable exercise card); typing in a field or tapping the
    // delete button never starts a swipe.
    e.stopPropagation();
    if (disabled || phase !== "idle" || (e.target as HTMLElement).closest("input, textarea, select, [data-swipe-action]")) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    intent.current = "undecided";
  };

  const base = dx === SWIPE_ACTION_WIDTH ? SWIPE_ACTION_WIDTH : 0;
  const baseRef = useRef(0);

  const onPointerMove = (e: ReactPointerEvent) => {
    const s = start.current;
    if (!s) return;
    const mx = e.clientX - s.x;
    const my = e.clientY - s.y;
    if (intent.current === "undecided") {
      intent.current = swipeIntent(s.x, mx, my, base > 0);
      if (intent.current === "horizontal") {
        // Start from where the finger is now, so the row does not jump by the intent slop.
        baseRef.current = base - Math.sign(mx) * SWIPE_INTENT_SLOP;
        setDragging(true);
        ref.current?.setPointerCapture?.(s.id);
      }
    }
    if (intent.current === "horizontal") {
      const width = ref.current?.getBoundingClientRect().width ?? 0;
      setDx(Math.min(width, Math.max(0, baseRef.current + mx)));
    } else if (intent.current !== "undecided") start.current = null; // vertical scroll or drawer edge: not ours
  };

  const onPointerUp = () => {
    const wasSwipe = start.current && intent.current === "horizontal";
    start.current = null;
    if (!wasSwipe) return;
    setDragging(false);
    const release = swipeRelease(dx, ref.current?.getBoundingClientRect().width ?? 0);
    if (release === "delete") remove();
    else setDx(release === "open" ? SWIPE_ACTION_WIDTH : 0);
  };

  const onPointerCancel = () => {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    setDx(baseRef.current);
  };

  const settle = dragging ? "none" : `${phase === "out" ? SWIPE_OUT_MS : SWIPE_SETTLE_MS}ms ${EASE}`;
  return (
    <div
      ref={ref}
      data-testid="swipe-row"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      style={{
        position: "relative",
        touchAction: "pan-y",
        // A drag must not select the row's text (fields inside keep their own selection).
        userSelect: "none",
        WebkitUserSelect: "none",
        overflow: dx > 0 || phase !== "idle" ? "hidden" : undefined,
        height: phase === "collapse" ? 0 : (height ?? undefined),
        opacity: phase === "collapse" ? 0 : 1,
        transition: phase === "collapse" ? `height ${SWIPE_COLLAPSE_MS}ms ${EASE}, opacity ${SWIPE_COLLAPSE_MS}ms` : undefined,
      }}
    >
      {dx > 0 && (
        <button
          type="button"
          data-swipe-action
          aria-label="Usuń"
          onClick={remove}
          className="absolute left-0 top-0 bottom-0 flex items-center justify-end border-none cursor-pointer"
          style={{
            width: Math.max(0, dx - SWIPE_GAP),
            paddingRight: (SWIPE_ACTION_WIDTH - 18) / 2,
            borderRadius: 12,
            // Soft tint with a red icon, not a full red block (owner feedback).
            background: "color-mix(in srgb, var(--gg-error) 18%, transparent)",
            color: "var(--gg-error)",
            transition: dragging ? "none" : `width ${settle}`,
          }}
        >
          <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6l-1 14H6L5 6M10 11v6M14 11v6M9 6V4h6v2" />
          </svg>
        </button>
      )}
      <div style={{ position: "relative", transform: dx ? `translateX(${dx}px)` : undefined, willChange: "transform", transition: dragging ? "none" : `transform ${settle}` }}>
        {children}
        {open && (
          // While open, a tap on the row closes it instead of reaching the controls underneath.
          <div className="absolute inset-0" onClick={() => setDx(0)} />
        )}
      </div>
    </div>
  );
}
