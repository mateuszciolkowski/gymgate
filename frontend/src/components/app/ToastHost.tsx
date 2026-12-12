import { useEffect, useState } from "react";
import { subscribeToast } from "@/utils/toast";

/** Shows the messages from showToast() above the bottom navigation (#208). */
export function ToastHost() {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => subscribeToast(setMessage), []);
  return (
    <div role="status" aria-live="polite" className="fixed left-1/2 -translate-x-1/2 z-[60] w-max max-w-[calc(100%-32px)]" style={{ bottom: "calc(140px + env(safe-area-inset-bottom))" }}>
      {message && (
        <div
          data-testid="toast"
          className="rounded-xl px-4 py-3 shadow-lg text-[13px] font-medium text-center"
          style={{ background: "var(--gg-surface3)", border: "1px solid var(--gg-border-med)", color: "var(--gg-text)" }}
        >
          {message}
        </div>
      )}
    </div>
  );
}
