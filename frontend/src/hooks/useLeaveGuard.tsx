import { useCallback, useState, type ReactNode } from "react";
import { DiscardModal } from "@/components/ui/Modal";
import { hasUnsavedForm, onlyDrafts, unsavedFormsSave, type SaveForm } from "@/utils/leaveGuard";
import { showToast } from "@/utils/toast";

/**
 * `requestLeave(action)` runs the action at once, or after the question when a form has unsaved input (#330);
 * `dialog` is the question to render once. Used for every way out the screens cannot see themselves: tabs and the drawer.
 */
export function useLeaveGuard(): { requestLeave: (action: () => void) => void; dialog: ReactNode } {
  const [pending, setPending] = useState<{ action: () => void; save: SaveForm | null; draft: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const requestLeave = useCallback((action: () => void) => {
    if (hasUnsavedForm()) setPending({ action, save: unsavedFormsSave(), draft: onlyDrafts() });
    else action();
  }, []);
  const saveAndLeave = async ({ action, save, draft }: { action: () => void; save: SaveForm; draft: boolean }) => {
    setSaving(true);
    const saved = await save().catch(() => false);
    setSaving(false);
    setPending(null);
    if (saved) action();
    else showToast(draft ? "Nie wysłano. Szkic czeka w tej przeglądarce." : "Nie zapisano. Popraw błąd w formularzu."); // the form's own error may be scrolled away
  };
  const save = pending?.save;
  const dialog = (
    <DiscardModal
      isOpen={pending !== null}
      saving={saving}
      draft={pending?.draft}
      onSave={pending && save ? () => void saveAndLeave({ action: pending.action, save, draft: pending.draft }) : undefined}
      onLeave={() => {
        setPending(null);
        pending?.action();
      }}
      onStay={() => !saving && setPending(null)}
    />
  );
  return { requestLeave, dialog };
}
