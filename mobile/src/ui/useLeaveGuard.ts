import { usePreventRemove } from "expo-router";
import { useState, type MutableRefObject } from "react";
import { confirmDiscard } from "./alerts";
import { showToast } from "./toast";

/**
 * Asks "Niezapisane zmiany" before a screen with unsaved input is removed (back button, swipe back, Android back,
 * `router.back()`), then carries on with the same navigation on "Wyjdź" (#330, PWA `useLeaveGuard`).
 * `onLeave` runs once the screen is really left. `save` adds "Zapisz i wyjdź"; it returns false when nothing was saved (the form shows why).
 * Takes the `dirtyRef` of `useFormDirty`, so a leave right after a save is not asked about.
 */
export function useLeaveGuard(dirtyRef: MutableRefObject<boolean>, isDirty: boolean, { onLeave, save }: { onLeave?: () => void; save?: () => boolean } = {}): void {
  const [leaving, setLeaving] = useState(false);
  usePreventRemove(isDirty && !leaving, ({ repeat }) => {
    // Saved a moment ago: the state has not caught up with the ref yet.
    if (!dirtyRef.current) return repeat();
    void confirmDiscard(!!save).then((answer) => {
      if (!answer) return;
      if (answer === "save" && !save?.()) return showToast("Nie zapisano. Popraw błąd w formularzu."); // the form's own error may be scrolled away
      onLeave?.();
      setLeaving(true);
      repeat();
    });
  });
}
