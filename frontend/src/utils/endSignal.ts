import { loadRestSound } from "./progressionStore";
import { playRestSound } from "./restSound";

const VIBRATION = [200, 100, 200];

/** The end of a countdown: a pulse where the browser allows it (not iOS Safari) and a beep, unless "Dźwięk na koniec" is off. */
export function signalEnd(): void {
  try {
    navigator.vibrate?.(VIBRATION);
  } catch {
    // a browser without vibration, or one that refuses it before a tap
  }
  if (loadRestSound()) playRestSound();
}
