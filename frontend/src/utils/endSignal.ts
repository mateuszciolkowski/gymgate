import { loadRestSound, loadRestVibration } from "./progressionStore";
import { playRestSound } from "./restSound";

const VIBRATION = [200, 100, 200];

/** Safari on iPhone never lets a page vibrate, also one added to the home screen. */
export const canVibrate = (): boolean => typeof navigator.vibrate === "function";

export function vibrateEnd(): void {
  try {
    navigator.vibrate?.(VIBRATION);
  } catch {
    // a browser that refuses it before a tap
  }
}

/** The end of a countdown: a vibration if "Wibracja na koniec" is on (#639) and a beep unless "Dźwięk na koniec" is off. */
export function signalEnd(): void {
  if (loadRestVibration()) vibrateEnd();
  if (loadRestSound()) playRestSound();
}
