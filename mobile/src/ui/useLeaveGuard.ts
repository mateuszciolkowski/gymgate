import { usePreventRemove } from "expo-router";
import { useState, type MutableRefObject } from "react";
import { confirmDiscard } from "./alerts";

/**
 * Asks "Niezapisane zmiany" before a screen with unsaved input is removed (back button, swipe back, Android back,
 * `router.back()`), then carries on with the same navigation on "Wyjdź" (#330, PWA `useLeaveGuard`).
 * `onLeave` runs once the question was answered with "Wyjdź". Takes the `dirtyRef` of `useFormDirty`, so a leave right after a save is not asked about.
 */
export function useLeaveGuard(dirtyRef: MutableRefObject<boolean>, isDirty: boolean, onLeave?: () => void): void {
  const [leaving, setLeaving] = useState(false);
  usePreventRemove(isDirty && !leaving, ({ repeat }) => {
    // Saved a moment ago: the state has not caught up with the ref yet.
    if (!dirtyRef.current) return repeat();
    void confirmDiscard().then((leave) => {
      if (!leave) return;
      onLeave?.();
      setLeaving(true);
      repeat();
    });
  });
}
