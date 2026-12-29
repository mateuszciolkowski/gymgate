import { useEffect, useRef, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { formatNumber } from "@/domain/numberFormat";
import { fonts, MAX_FONT_SCALE, pwaBarlow, radius, tabularNums, useTheme } from "@/theme";
import { useLowWindow } from "./NumPad";

const HOLD_DELAY_MS = 400;
const REPEAT_MS = 100;
/** A hold never runs on by itself: at most 3 s of repeats, then the finger has to press again (as in the PWA). */
const MAX_REPEATS = 30;

/** A tap fires once; holding fires again every 100 ms after 400 ms (#207, PWA StepField). Any end of the touch stops it. */
export function HoldButton({ label, text, testID, onFire }: { label: string; text: string; testID: string; onFire: () => void }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const stop = () => {
    clearInterval(timer.current);
    timer.current = undefined;
  };
  useEffect(() => stop, []);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
      onPress={onFire}
      delayLongPress={HOLD_DELAY_MS}
      onPressIn={stop}
      onLongPress={() => {
        stop();
        onFire();
        let repeats = 0;
        timer.current = setInterval(() => {
          if (++repeats > MAX_REPEATS) stop();
          else onFire();
        }, REPEAT_MS);
      }}
      onPressOut={stop}
      style={[styles.button, { backgroundColor: c.surface2 }]}
    >
      <Text style={[styles.text, display(700), tabularNums, { color: c.text }]}>{text}</Text>
    </Pressable>
  );
}

interface StepFieldProps {
  label: string;
  what: string;
  step: number;
  unit?: string;
  testID: string;
  /** The digits go to this field. */
  active: boolean;
  onStep: (delta: number) => void;
  /** The input. */
  children: ReactNode;
}

/** A big set field with − and + under it (ADR 094, PWA StepField): the weight step comes from the settings, reps step by 1 (#207). */
export function StepField({ label, what, step, unit = "", testID, active, onStep, children }: StepFieldProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const low = useLowWindow();
  const n = formatNumber(step);
  return (
    <View style={styles.root}>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.label, { color: c.textSub }]}>{label}</Text>
      <View style={[styles.field, low && styles.fieldLow, { backgroundColor: c.bg, borderColor: active ? c.a1 : c.border }]}>{children}</View>
      <View style={styles.steps}>
        <HoldButton label={`Zmniejsz ${what} o ${n}${unit}`} text={`−${n}`} testID={`${testID}-minus`} onFire={() => onStep(-step)} />
        <HoldButton label={`Zwiększ ${what} o ${n}${unit}`} text={`+${n}`} testID={`${testID}-plus`} onFire={() => onStep(step)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minWidth: 0, gap: 8 },
  label: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 16, textAlign: "center" },
  field: { height: 64, borderRadius: 16, borderWidth: 2, overflow: "hidden" },
  fieldLow: { height: 54 },
  steps: { flexDirection: "row", gap: 8 },
  button: { flex: 1, height: 44, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  text: { fontFamily: pwaBarlow[700], fontSize: 16 },
});
