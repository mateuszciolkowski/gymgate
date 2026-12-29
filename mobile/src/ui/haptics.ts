import * as Haptics from "expo-haptics";
import { Vibration } from "react-native";
import { loadRestVibration } from "@/features/settings/progressionStore";

/** Light tap for switches and set saves; success pattern for finishing a workout. Failures (no motor, simulator) are ignored. */
export const tapHaptic = () =>
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
export const successHaptic = () =>
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);

const END_PATTERN = [0, 200, 100, 200];

/** The motor pattern plus the success haptic; no sound, which would need an audio module. */
export const vibrateEnd = () => {
  try {
    Vibration.vibrate(END_PATTERN);
  } catch {
    // no vibration motor
  }
  successHaptic();
};

/** The end of a countdown (rest, timer, timed set): only with "Wibracja na koniec" on (#639). */
export const signalEnd = () => {
  if (loadRestVibration()) vibrateEnd();
};
