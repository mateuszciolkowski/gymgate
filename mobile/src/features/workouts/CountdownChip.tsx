import { useEffect, useReducer, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { fonts, toBoxShadow, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { Drain, Enter, Pulse } from "@/ui/motion";
import { ScaledText as Text } from "@/ui/ScaledText";

const TICK_MS = 250;
const readClock = () => Date.now();

/** The current time while something counts down to `endAt`; the caller computes what is left, so a paused app catches up by itself. */
export function useCountdownClock(endAt: number | null): number {
  const [now, tick] = useReducer(readClock, undefined, readClock);
  // A new countdown starts from the time it is now, not from the last tick, which may be minutes old.
  const [counted, setCounted] = useState(endAt);
  if (endAt !== counted) {
    setCounted(endAt);
    tick();
  }
  useEffect(() => {
    if (endAt === null) return;
    tick();
    const id = setInterval(tick, TICK_MS);
    return () => clearInterval(id);
  }, [endAt]);
  return now;
}

interface Props {
  testID: string;
  label: string;
  /** Left out where the label says it all. */
  time?: string;
  done: boolean;
  /** Draws the time left as a shrinking line. */
  leftMs?: number;
  closeLabel: string;
  onClose: () => void;
  /** More buttons before the ✕. */
  children?: ReactNode;
}

/** The small pill above the action bar, shared by the rest (#339) and the timer started by hand (#607, PWA CountdownChip). */
export function CountdownChip({ testID, label, time, done, leftMs, closeLabel, onClose, children }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const fg = done ? c.onAccent : c.text;
  return (
    <Enter from={{ y: 90 }} ms={340} spring>
    <Pulse on={done}>
    <View
      testID={testID}
      accessibilityRole="timer"
      accessibilityLabel={label}
      style={[styles.chip, { backgroundColor: done ? c.a1 : c.navBg, borderColor: c.borderMed, boxShadow: toBoxShadow(theme.shadowElevated) }]}
    >
      <Text accessibilityLiveRegion="polite" style={[styles.label, { color: fg }]}>{label}</Text>
      {time ? <Text testID={`${testID}-time`} style={[styles.time, { color: fg }]}>{time}</Text> : null}
      {children}
      <Pressable testID={`${testID}-dismiss`} accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} hitSlop={6} style={chipStyles.button}>
        <Icon name="close" size={14} color={fg} />
      </Pressable>
      {leftMs !== undefined && !done ? <Drain ms={leftMs} color={c.a1} style={styles.drain} /> : null}
    </View>
    </Pulse>
    </Enter>
  );
}

export const chipStyles = StyleSheet.create({
  button: { minWidth: 40, height: 36, borderRadius: 999, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  buttonText: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
});

const styles = StyleSheet.create({
  chip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, borderWidth: 1, paddingLeft: 14, paddingRight: 6, paddingVertical: 4, marginBottom: 8 },
  drain: { position: "absolute", left: 20, right: 20, bottom: 2, height: 3, borderRadius: 2 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
  time: { fontFamily: fonts.dmSans[700], fontSize: 18, lineHeight: 26, minWidth: 44, textAlign: "center", fontVariant: ["tabular-nums"] },
});
