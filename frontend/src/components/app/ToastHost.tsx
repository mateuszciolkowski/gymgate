import { useEffect, useState } from "react";
import { hideToast, subscribeToast, type Toast } from "@/utils/toast";

/** Shows the messages from showToast() above the bottom navigation (#208); an action is a button like "Cofnij" in UndoToast. */
export function ToastHost() {
  const [toast, setToast] = useState<Toast | null>(null);
  useEffect(() => subscribeToast(setToast), []);
  const action = toast?.action;
  return (
    <div role="status" aria-live="polite" className="fixed left-1/2 -translate-x-1/2 z-[60] w-max max-w-[calc(100%-32px)]" style={{ bottom: "calc(140px + env(safe-area-inset-bottom))" }}>
      {toast && (
        <div
          data-testid="toast"
          className={`rounded-xl px-4 py-3 shadow-lg text-[13px] font-medium ${action ? "flex items-center gap-4" : "text-center"}`}
          style={{ background: "var(--gg-surface3)", border: "1px solid var(--gg-border-med)", color: "var(--gg-text)" }}
        >
          <span>{toast.message}</span>
          {action && (
            <button
              type="button"
              onClick={() => {
                hideToast();
                action.onPress();
              }}
              className="min-h-11 px-2 -my-2 -mr-2 border-none bg-transparent cursor-pointer text-[13px] font-bold"
              style={{ color: "var(--gg-a2)" }}
            >
              {action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
