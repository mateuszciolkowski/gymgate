import { useEffect, useRef } from "react";
import { INITIAL_SHAKE_STATE, stepShake } from "@/utils/shake";

const G = 9.80665;

/** iOS Safari gates DeviceMotion behind a permission prompt (user gesture); we do not ask, so no shake there. */
function needsPermission(): boolean {
  return typeof (DeviceMotionEvent as unknown as { requestPermission?: unknown }).requestPermission === "function";
}

function isTyping(): boolean {
  const el = document.activeElement;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || (el as HTMLElement).isContentEditable);
}

/**
 * Calls `onShake` when the device is shaken (#145). Works where `devicemotion` needs no permission (Android Chrome);
 * silently does nothing on iOS (permission prompt), desktop and any browser without the sensor. Listens only while
 * `enabled` and the page is visible; ignores shakes while a text field has focus.
 */
export function useShake(onShake: () => void, enabled: boolean) {
  const handler = useRef(onShake);
  useEffect(() => {
    handler.current = onShake;
  });

  useEffect(() => {
    if (!enabled || typeof window === "undefined" || typeof DeviceMotionEvent === "undefined" || needsPermission()) return;
    let state = INITIAL_SHAKE_STATE;
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (document.visibilityState !== "visible" || !a || a.x == null || a.y == null || a.z == null) return;
      const r = stepShake(state, Date.now(), a.x / G, a.y / G, a.z / G);
      state = r.state;
      if (r.shake && !isTyping()) handler.current();
    };
    window.addEventListener("devicemotion", onMotion);
    return () => window.removeEventListener("devicemotion", onMotion);
  }, [enabled]);
}
