import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Vibration, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { formatRest, REST_ADJUST_SECONDS, restPhase, restRemaining } from "@/domain/restTimer";
import { fonts, toBoxShadow, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { successHaptic } from "@/ui/haptics";
import { adjustRest, dismissRest, useRestTimer } from "./restTimerStore";

const TICK_MS = 250;
const VIBRATION = [0, 200, 100, 200];

/** Motor pattern plus the system success haptic; no sound, which would need an asset. Failures (no motor, simulator) are ignored. */
const alertEnd = () => {
  try {
    Vibration.vibrate(VIBRATION);
  } catch {
    // no vibration motor
  }
  successHaptic();
};

/**
 * Rest countdown after a saved set (#339, PWA RestTimerChip), a small chip above the action bar: remaining time from
 * the end time, −15 s / +15 s, dismiss. At 0 it vibrates once, shows "Koniec przerwy" for a moment and goes away.
 */
export function RestTimerChip({ workoutId }: { workoutId: string }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const rest = useRestTimer();
  const [now, setNow] = useState(() => Date.now());
  const notified = useRef<number | null>(null);
  const endAt = rest && rest.workoutId === workoutId ? rest.endAt : null;

  useEffect(() => {
    if (endAt === null) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, TICK_MS);
    return () => clearInterval(id);
  }, [endAt]);

  const phase = endAt === null ? null : restPhase(endAt, now);
  useEffect(() => {
    if (endAt === null || phase === null) return;
    if (phase === "expired") dismissRest();
    else if (phase === "done" && notified.current !== endAt) {
      notified.current = endAt;
      alertEnd();
    }
  }, [endAt, phase]);

  if (endAt === null || phase === null || phase === "expired") return null;
  const done = phase === "done";
  const fg = done ? c.onAccent : c.text;
  const button = (testID: string, label: string, onPress: () => void, text: string) => (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={[styles.button, { backgroundColor: c.surface }]}>
      <Text style={[styles.buttonText, { color: c.text }]}>{text}</Text>
    </Pressable>
  );
  return (
    <View
      testID="rest-timer"
      accessibilityRole="timer"
      accessibilityLabel={done ? "Koniec przerwy" : "Przerwa"}
      style={[styles.chip, { backgroundColor: done ? c.a1 : c.navBg, borderColor: c.borderMed, boxShadow: toBoxShadow(theme.shadowElevated) }]}
    >
      <Text style={[styles.label, { color: fg }]}>{done ? "Koniec przerwy" : "Przerwa"}</Text>
      <Text testID="rest-timer-time" style={[styles.time, { color: fg }]}>{formatRest(restRemaining(endAt, now))}</Text>
      {done ? null : button("rest-timer-minus", "Skróć przerwę o 15 sekund", () => adjustRest(-REST_ADJUST_SECONDS), "−15")}
      {done ? null : button("rest-timer-plus", "Wydłuż przerwę o 15 sekund", () => adjustRest(REST_ADJUST_SECONDS), "+15")}
      <Pressable testID="rest-timer-dismiss" accessibilityRole="button" accessibilityLabel="Zamknij timer przerwy" onPress={dismissRest} hitSlop={6} style={styles.button}>
        <Icon name="close" size={14} color={fg} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, borderWidth: 1, paddingLeft: 14, paddingRight: 6, paddingVertical: 4, marginBottom: 8 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
  time: { fontFamily: fonts.dmSans[700], fontSize: 18, lineHeight: 26, minWidth: 44, textAlign: "center", fontVariant: ["tabular-nums"] },
  button: { minWidth: 40, height: 36, borderRadius: 999, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  buttonText: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
});
