import { requireOptionalNativeModule } from "expo";
import { useSyncExternalStore } from "react";
import { useReducedMotion } from "react-native-reanimated";

/** The native part of `expo-battery`. Its own JS throws in a build made before it was added; this is null there. */
interface Battery {
  isLowPowerModeEnabledAsync: () => Promise<boolean>;
  addListener: (event: "Expo.powerModeDidChange", listener: (e: { lowPowerMode: boolean }) => void) => unknown;
}

let saving = false;
let started = false;
const listeners = new Set<() => void>();
const set = (on: boolean) => {
  saving = on;
  listeners.forEach((l) => l());
};

/** One native listener for the whole app, kept for as long as it runs. */
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!started) {
    started = true;
    const battery = requireOptionalNativeModule<Battery>("ExpoBattery");
    Promise.resolve(battery?.isLowPowerModeEnabledAsync()).then((on) => on && set(true), () => undefined);
    battery?.addListener("Expo.powerModeDidChange", (e) => set(e.lowPowerMode));
  }
  return () => listeners.delete(listener);
}

/** True when nothing should move: "reduce motion", or the phone saves energy (ADR 161, PWA `utils/calm.ts`). */
export function useStill(): boolean {
  const reduced = useReducedMotion();
  const low = useSyncExternalStore(subscribe, () => saving);
  return reduced || low;
}
