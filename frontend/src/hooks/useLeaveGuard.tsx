import { useCallback, useState, type ReactNode } from "react";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { hasUnsavedForm } from "@/utils/leaveGuard";

/**
 * `requestLeave(action)` runs the action at once, or after the question when a form has unsaved input (#330);
 * `dialog` is the question to render once. Used for every way out the screens cannot see themselves: tabs and the drawer.
 */
export function useLeaveGuard(): { requestLeave: (action: () => void) => void; dialog: ReactNode } {
  const [pending, setPending] = useState<(() => void) | null>(null);
  const requestLeave = useCallback((action: () => void) => {
    if (hasUnsavedForm()) setPending(() => action);
    else action();
  }, []);
  const dialog = (
    <ConfirmModal
      title="Niezapisane zmiany"
      message={pending ? "Wyjść bez zapisywania? Wpisane dane przepadną." : null}
      confirmLabel="Wyjdź"
      cancelLabel="Zostań"
      onConfirm={() => {
        const action = pending;
        setPending(null);
        action?.();
      }}
      onClose={() => setPending(null)}
    />
  );
  return { requestLeave, dialog };
}
