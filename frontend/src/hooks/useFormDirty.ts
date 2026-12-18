import { useEffect, useRef, useState } from "react";
import { isFormDirty } from "@/utils/formDirty";
import { setFormDirty } from "@/utils/leaveGuard";

/**
 * The one pattern of every form with a Save button (#330): `isDirty` is false until the values differ from `initial`
 * (and false again once they are changed back, or saved), so the button stays disabled; while dirty the form is registered with
 * the leave guard and the browser asks before the tab is closed or reloaded. Call `markSaved()` right before leaving
 * after a successful save, so that leave is not asked about.
 */
export function useFormDirty(initial: unknown, current: unknown): { isDirty: boolean; markSaved: () => void } {
  // After a save the values saved become the starting point, so a form that stays open is clean again.
  const [saved, setSaved] = useState<{ values: unknown } | null>(null);
  const id = useRef(Symbol("form"));
  const latest = useRef(current);
  latest.current = current;
  const isDirty = isFormDirty(saved ? saved.values : initial, current);

  useEffect(() => {
    const key = id.current;
    setFormDirty(key, isDirty);
    return () => setFormDirty(key, false);
  }, [isDirty]);

  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  return {
    isDirty,
    markSaved: () => {
      setFormDirty(id.current, false);
      setSaved({ values: latest.current });
    },
  };
}
