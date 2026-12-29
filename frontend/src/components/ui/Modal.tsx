import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useBackLayer } from "@/hooks/useBackLayer";
import { useDialogBehavior } from "@/hooks/useDialogBehavior";
import { leaveBehind, move } from "@/utils/motion";
import { Button } from "./Button";
import { ThemedIcon } from "@/components/icons/ThemedIcon";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: string;
  children: ReactNode;
  /** "wide": as "md" on a phone, room for things side by side on a wider screen. */
  maxWidth?: "sm" | "md" | "lg" | "xl" | "wide";
  showCloseButton?: boolean;
  /** Unsaved input: a backdrop click or Escape asks before closing (#291). The close button and the dialog's own buttons do not. */
  dirty?: boolean;
  /** The form's own save, which closes the dialog when it succeeds: adds "Zapisz i wyjdź" to that question. */
  onSave?: () => void;
  /** The dialog shows its second step: an arrow before the title, Escape and the browser's "back" return to the first one. */
  onBack?: () => void;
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
  onSave,
  onBack,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [askDiscard, setAskDiscard] = useState(false);
  const dismiss = dirty ? () => setAskDiscard(true) : onClose;

  useDialogBehavior(panelRef, isOpen, onBack ?? dismiss);
  const inStep = !!onBack;
  useBackLayer(isOpen && inStep, () => onBack?.(), "dialog");
  // The control that changed the step is gone, so focus would fall behind the dialog.
  useEffect(() => {
    if (isOpen) panelRef.current?.focus({ preventScroll: true });
  }, [isOpen, inStep]);

  // The window is gone at once; a copy of it fades away (ADR 138).
  const backdrop = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = isOpen ? backdrop.current : null;
    if (!el) return;
    return () =>
      leaveBehind(el, (copy) =>
        Promise.all([
          move(copy, [{ opacity: 1 }, { opacity: 0 }], 130, { easing: "ease-out" }),
          move(copy.firstElementChild, [{ transform: "none" }, { transform: "scale(0.95)" }], 130, { easing: "ease-out" }),
        ]),
      );
  }, [isOpen]);

  if (!isOpen) return null;

  const maxWidthClass = {
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-lg",
    xl: "max-w-xl",
    wide: "max-w-md md:max-w-4xl",
  }[maxWidth];

  // In the body: inside an animated screen `fixed` would cover only that screen, not the bars around it.
  const panel = createPortal(
    <div
      ref={backdrop}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fadeIn"
      style={{ padding: "calc(env(safe-area-inset-top, 0px) + 16px) 16px calc(env(safe-area-inset-bottom, 0px) + 16px)" }}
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
        className={`gg-modal gg-look-panel outline-none w-full ${maxWidthClass} rounded-2xl p-5 sm:p-6 shadow-2xl transition-all animate-scaleUp overflow-hidden flex flex-col max-h-full`}
      >
        {(title || showCloseButton) && (
          <div className="flex items-center justify-between gap-3 mb-5 shrink-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="gg-icon-btn hit-44 -ml-1.5 w-8 h-8 rounded-full border-none bg-transparent cursor-pointer flex items-center justify-center shrink-0"
                style={{ color: "var(--gg-text)" }}
                aria-label="Wróć"
              >
                <svg className="gg-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </button>
            )}
            <div className="min-w-0 flex-1">
              {typeof title === "string" ? (
                <h3 id={titleId} className="gg-modal-title font-barlow font-bold text-[20px] leading-tight m-0 line-clamp-2" style={{ color: "var(--gg-text)" }}>
                  {title}
                </h3>
              ) : (
                <div id={titleId} className="gg-modal-title">{title}</div>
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
                className="gg-icon-btn gg-look-fill hit-44 w-8 h-8 rounded-full border-none cursor-pointer flex items-center justify-center shrink-0 transition-colors"
                style={{ color: "var(--gg-text-muted)" }}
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

        {/* A window taller than the screen scrolls here, under its title (#466); the negative margin keeps focus rings whole. */}
        <div className="min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain -mx-5 px-5 -mt-1 pt-1 -mb-5 pb-5 sm:-mx-6 sm:px-6 sm:-mb-6 sm:pb-6" data-testid="modal-body">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
  if (!askDiscard) return panel;
  return (
    <>
      {panel}
      <DiscardModal
        isOpen
        onSave={onSave && (() => { setAskDiscard(false); onSave(); })}
        onLeave={() => {
          setAskDiscard(false);
          onClose();
        }}
        onStay={() => setAskDiscard(false)}
      />
    </>
  );
}

interface DiscardModalProps {
  isOpen: boolean;
  /** Missing = the form cannot save by itself: only "Wyjdź". */
  onSave?: () => void;
  saving?: boolean;
  /** The input is kept as a draft either way (ADR 074): the choice is to send it now or later. */
  draft?: boolean;
  onLeave: () => void;
  onStay: () => void;
}

/** The question about unsaved input (#291, #330), the same for dialogs and full-screen forms. The X or a tap outside stays on the form. */
export function DiscardModal({ isOpen, onSave, saving = false, draft = false, onLeave, onStay }: DiscardModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onStay} title={draft ? "Niewysłane zmiany" : "Niezapisane zmiany"} maxWidth="sm">
      <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>
        {draft ? "Wysłać zmiany teraz? Szkic zostanie w tej przeglądarce." : onSave ? "Zapisać zmiany przed wyjściem?" : "Wyjść bez zapisywania? Wpisane dane przepadną."}
      </p>
      <div className="flex flex-col gap-2.5 mt-5">
        {onSave && (
          <Button size="md" fullWidth onClick={onSave} loading={saving} loadingText={draft ? "Wysyłanie…" : "Zapisywanie…"}>
            {draft ? "Wyślij i wyjdź" : "Zapisz i wyjdź"}
          </Button>
        )}
        <Button variant={draft ? "secondary" : "danger"} size="md" fullWidth onClick={onLeave} disabled={saving}>
          {draft ? "Zostaw szkic i wyjdź" : onSave ? "Wyjdź bez zapisywania" : "Wyjdź"}
        </Button>
      </div>
    </Modal>
  );
}
