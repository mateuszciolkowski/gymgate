import * as Haptics from "expo-haptics";
import { Vibration } from "react-native";

/** Light tap for switches and set saves; success pattern for finishing a workout. Failures (no motor, simulator) are ignored. */
export const tapHaptic = () =>
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
export const successHaptic = () =>
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);

const END_PATTERN = [0, 200, 100, 200];

/** The end of a countdown (rest, timer): the motor pattern plus the success haptic; no sound, which would need an audio module. */
export const signalEnd = () => {
  try {
    Vibration.vibrate(END_PATTERN);
  } catch {
    // no vibration motor
  }
  successHaptic();
};
