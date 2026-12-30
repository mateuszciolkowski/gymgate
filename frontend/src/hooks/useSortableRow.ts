import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { motionOn, slideIn } from "@/utils/motion";

/** `useSortable` with the look of a held row: it is lifted while dragged and settles softly where it is dropped (ADR 138). */
export function useSortableRow(id: string) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const node = useRef<HTMLDivElement | null>(null);
  const held = useRef<DOMRect | null>(null);
  useLayoutEffect(() => {
    const el = node.current;
    if (!el) return;
    if (isDragging) {
      held.current = el.getBoundingClientRect();
      return;
    }
    const from = held.current;
    held.current = null;
    if (!from || !motionOn()) return;
    const to = el.getBoundingClientRect();
    void slideIn(el, `translateY(${from.top + from.height / 2 - to.top - to.height / 2}px) scale(1.03)`, 260);
  }, [isDragging, transform]);
  const at = CSS.Transform.toString(transform);
  const style: CSSProperties = isDragging
    ? { transform: `${at ?? ""}${motionOn() ? " scale(1.03)" : ""}`.trim() || undefined, position: "relative", zIndex: 2, background: "var(--gg-surface2)", borderRadius: "var(--gg-radius-md)", boxShadow: "var(--gg-shadow-elevated)" }
    : { transform: at, transition };
  const ref = (el: HTMLDivElement | null) => {
    node.current = el;
    setNodeRef(el);
  };
  return { attributes, listeners, ref, style };
}
