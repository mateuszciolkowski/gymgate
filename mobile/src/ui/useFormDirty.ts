import { useLayoutEffect, useRef, useState, type MutableRefObject } from "react";
import { isFormDirty } from "@/domain/formDirty";

/**
 * The one pattern of every form with a Save button (#330, PWA `useFormDirty`): `isDirty` is false until the values
 * differ from `initial` (and false again once they are changed back, or saved), so the button stays disabled.
 * `markSaved()` right before leaving after a successful save keeps that leave from being asked about;
 * `dirtyRef` is what `useLeaveGuard` reads when the screen is about to be removed.
 */
export function useFormDirty(
  initial: unknown,
  current: unknown,
): { isDirty: boolean; markSaved: () => void; dirtyRef: MutableRefObject<boolean> } {
  // After a save the values saved become the starting point, so a form that stays open is clean again.
  const [saved, setSaved] = useState<{ values: unknown } | null>(null);
  const latest = useRef(current);
  useLayoutEffect(() => {
    latest.current = current;
  });
  const isDirty = isFormDirty(saved ? saved.values : initial, current);
  const dirtyRef = useRef(isDirty);
  useLayoutEffect(() => {
    dirtyRef.current = isDirty;
  }, [isDirty]);
  return {
    isDirty,
    dirtyRef,
    markSaved: () => {
      dirtyRef.current = false;
      setSaved({ values: latest.current });
    },
  };
}
