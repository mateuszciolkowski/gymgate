import { useEffect, useRef, type RefObject } from "react";
import { useBackLayer } from "./useBackLayer";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Open dialogs, the top one last: Escape and Tab belong to it alone when one opens over another.
const openDialogs: object[] = [];

/**
 * What every dialog does (#291, ADR 077): focus moves into the panel on open, Tab stays inside and focus returns to the
 * trigger on close; Escape and the browser's "back" call `onDismiss`. The panel needs `tabIndex={-1}`.
 */
export function useDialogBehavior(panelRef: RefObject<HTMLElement | null>, isOpen: boolean, onDismiss: () => void): void {
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  });
  useBackLayer(isOpen, onDismiss, "dialog");

  useEffect(() => {
    if (!isOpen) return;
    const trigger = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    openDialogs.push(panelRef);
    panel?.focus({ preventScroll: true });
    const handleKey = (e: KeyboardEvent) => {
      if (openDialogs.at(-1) !== panelRef) return;
      if (e.key === "Escape") dismiss.current();
      if (e.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("keydown", handleKey);
      openDialogs.splice(openDialogs.indexOf(panelRef), 1);
      if (trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [isOpen, panelRef]);
}
