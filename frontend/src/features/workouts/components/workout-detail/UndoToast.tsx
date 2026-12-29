import { createPortal } from "react-dom";

interface UndoToastProps {
  message: string;
  onUndo: () => void;
}

/** Bottom toast with a "Cofnij" button, full width above the bottom navigation (#261). */
export function UndoToast({ message, onUndo }: UndoToastProps) {
  // In the body: inside an animated screen `fixed` would mean the end of that screen, not of the phone.
  return createPortal(
    <div
      role="status"
      data-testid="undo-toast"
      className="gg-toast-in fixed left-4 right-4 mx-auto max-w-xl z-50 flex items-center justify-between gap-4 rounded-xl px-4 py-3 shadow-lg"
      style={{
        bottom: "calc(98px + env(safe-area-inset-bottom))",
        background: "var(--gg-surface3)",
        border: "1px solid var(--gg-border-med)",
        color: "var(--gg-text)",
      }}
    >
      <span className="text-[13px] font-medium">{message}</span>
      <button
        type="button"
        onClick={onUndo}
        className="min-h-11 px-2 -my-2 -mr-2 border-none bg-transparent cursor-pointer text-[13px] font-bold"
        style={{ color: "var(--gg-a2)" }}
      >
        Cofnij
      </button>
    </div>,
    document.body,
  );
}
