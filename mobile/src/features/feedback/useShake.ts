import { Accelerometer } from "expo-sensors";
import { useEffect, useRef } from "react";
import { AppState, Keyboard } from "react-native";
import { INITIAL_SHAKE_STATE, stepShake } from "@/domain/shake";

const SAMPLE_INTERVAL_MS = 50;

/**
 * Calls `onShake` when the phone is shaken (#145). Listens to the accelerometer only while `enabled` and the app is in
 * the foreground; ignores shakes while the keyboard is up (typing). Native module `expo-sensors`.
 */
export function useShake(onShake: () => void, enabled: boolean) {
  const handler = useRef(onShake);
  useEffect(() => {
    handler.current = onShake;
  });

  useEffect(() => {
    if (!enabled) return;
    let state = INITIAL_SHAKE_STATE;
    let sub: { remove: () => void } | null = null;

    const start = () => {
      if (sub) return;
      state = INITIAL_SHAKE_STATE;
      Accelerometer.setUpdateInterval(SAMPLE_INTERVAL_MS);
      sub = Accelerometer.addListener(({ x, y, z }) => {
        const r = stepShake(state, Date.now(), x, y, z);
        state = r.state;
        if (r.shake && !Keyboard.isVisible()) handler.current();
      });
    };
    const stop = () => {
      sub?.remove();
      sub = null;
    };

    if (AppState.currentState === "active") start();
    const appSub = AppState.addEventListener("change", (s) => (s === "active" ? start() : stop()));
    return () => {
      appSub.remove();
      stop();
    };
  }, [enabled]);
}
