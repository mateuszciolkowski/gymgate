import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button";
import { ThemedIcon } from "@/components/icons/ThemedIcon";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Open dialogs, the top one last: Escape and Tab belong to it alone when one opens over another.
const openDialogs: object[] = [];

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: string;
  children: ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl";
  showCloseButton?: boolean;
  /** Unsaved input: a backdrop click or Escape asks before closing (#291). The close button and the dialog's own buttons do not. */
  dirty?: boolean;
}

export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "md",
  showCloseButton = true,
  dirty = false,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [askDiscard, setAskDiscard] = useState(false);
  const dismiss = dirty ? () => setAskDiscard(true) : onClose;

  useEffect(() => {
    if (!isOpen) return;
    openDialogs.push(panelRef);
    return () => void openDialogs.splice(openDialogs.indexOf(panelRef), 1);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && openDialogs.at(-1) === panelRef) {
        if (dirty) setAskDiscard(true);
        else onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, dirty]);

  // Focus moves into the dialog on open and returns to the trigger on close;
  // Tab is kept inside the dialog while it is open.
  useEffect(() => {
    if (!isOpen) return;
    const trigger = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    panel?.focus({ preventScroll: true });
    const handleTab = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !panel || openDialogs.at(-1) !== panelRef) return;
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
    document.addEventListener("keydown", handleTab);
    return () => {
      document.removeEventListener("keydown", handleTab);
      if (trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const maxWidthClass = {
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-lg",
    xl: "max-w-xl",
  }[maxWidth];

  // In the body: inside an animated screen `fixed` would cover only that screen, not the bars around it.
  const panel = createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={`outline-none w-full ${maxWidthClass} rounded-2xl p-5 sm:p-6 shadow-2xl transition-all animate-scaleUp overflow-hidden`}
        style={{
          background: "var(--gg-surface)",
          border: "1px solid var(--gg-border)",
        }}
      >
        {(title || showCloseButton) && (
          <div className="flex items-center justify-between gap-3 mb-5">
            <div className="min-w-0">
              {typeof title === "string" ? (
                <h3 id={titleId} className="font-barlow font-bold text-[20px] m-0 truncate" style={{ color: "var(--gg-text)" }}>
                  {title}
                </h3>
              ) : (
                <div id={titleId}>{title}</div>
              )}
              {subtitle && (
                <p className="text-[12px] m-0 mt-0.5" style={{ color: "var(--gg-text-muted)" }}>
                  {subtitle}
                </p>
              )}
            </div>

            {showCloseButton && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                className="hit-44 w-8 h-8 rounded-full border-none cursor-pointer flex items-center justify-center shrink-0 transition-colors"
                style={{ background: "var(--gg-surface2)", color: "var(--gg-text-muted)" }}
                aria-label="Zamknij"
              >
                <ThemedIcon id="close" size={15}>
                  <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </ThemedIcon>
              </button>
            )}
          </div>
        )}

        {children}
      </div>
    </div>,
    document.body,
  );
  if (!askDiscard) return panel;
  return (
    <>
      {panel}
      <Modal isOpen onClose={() => setAskDiscard(false)} title={DISCARD_TITLE} maxWidth="sm">
        <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>
          {DISCARD_MESSAGE}
        </p>
        <div className="flex flex-col gap-2.5 mt-5">
          <Button
            variant="danger"
            size="md"
            fullWidth
            onClick={() => {
              setAskDiscard(false);
              onClose();
            }}
          >
            Wyjdź
          </Button>
          <Button variant="secondary" size="md" fullWidth onClick={() => setAskDiscard(false)}>
            Zostań
          </Button>
        </div>
      </Modal>
    </>
  );
}

const DISCARD_TITLE = "Niezapisane zmiany";
const DISCARD_MESSAGE = "Wyjść bez zapisywania? Wpisane dane przepadną.";
