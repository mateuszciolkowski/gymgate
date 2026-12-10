interface UndoToastProps {
  message: string;
  onUndo: () => void;
}

/** Bottom toast with a "Cofnij" button (above the bottom navigation). */
export function UndoToast({ message, onUndo }: UndoToastProps) {
  return (
    <div
      role="status"
      data-testid="undo-toast"
      className="fixed left-1/2 -translate-x-1/2 z-50 flex items-center gap-4 rounded-xl px-4 py-3 shadow-lg"
      style={{
        bottom: "calc(88px + env(safe-area-inset-bottom))",
        background: "var(--gg-surface3)",
        border: "1px solid var(--gg-border-med)",
        color: "var(--gg-text)",
      }}
    >
      <span className="text-[13px] font-medium">{message}</span>
      <button
        type="button"
        onClick={onUndo}
        className="border-none bg-transparent cursor-pointer text-[13px] font-bold"
        style={{ color: "var(--gg-a2)" }}
      >
        Cofnij
      </button>
    </div>
  );
}
