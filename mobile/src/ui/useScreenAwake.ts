import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useEffect } from "react";

const TAG = "workout";

/** Keeps the screen on while `active` (#586, PWA useScreenAwake). */
export function useScreenAwake(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const asked = activateKeepAwakeAsync(TAG).catch(() => {});
    return () => void asked.then(() => deactivateKeepAwake(TAG)).catch(() => {});
  }, [active]);
}
