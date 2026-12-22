import { useEffect, useRef, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { formatNumber } from "@/domain/numberFormat";
import { pwaBarlow, radius, tabularNums, useTheme } from "@/theme";

const HOLD_DELAY_MS = 400;
const REPEAT_MS = 100;
/** A hold never runs on by itself: at most 3 s of repeats, then the finger has to press again (as in the PWA). */
const MAX_REPEATS = 30;

/** A tap fires once; holding fires again every 100 ms after 400 ms (#207, PWA StepField). Any end of the touch stops it. */
function HoldButton({ label, text, testID, onFire }: { label: string; text: string; testID: string; onFire: () => void }) {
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
      style={[styles.button, { backgroundColor: c.surface3 }]}
    >
      <Text style={[styles.text, display(700), tabularNums, { color: c.text }]}>{text}</Text>
    </Pressable>
  );
}

interface StepFieldProps {
  what: string;
  step: number;
  unit?: string;
  testID: string;
  /** The input between the buttons has the focus. */
  focused: boolean;
  onStep: (delta: number) => void;
  /** The input. */
  children: ReactNode;
}

/** A set field with − and + on its sides (ADR 079, PWA StepField): the weight step comes from the settings, reps step by 1 (#207). */
export function StepField({ what, step, unit = "", testID, focused, onStep, children }: StepFieldProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const n = formatNumber(step);
  return (
    <View style={[styles.field, { backgroundColor: c.surface, borderColor: focused ? c.a1 : c.borderMed }]}>
      <HoldButton label={`Zmniejsz ${what} o ${n}${unit}`} text={`−${n}`} testID={`${testID}-minus`} onFire={() => onStep(-step)} />
      {children}
      <HoldButton label={`Zwiększ ${what} o ${n}${unit}`} text={`+${n}`} testID={`${testID}-plus`} onFire={() => onStep(step)} />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: "row", height: 52, borderRadius: radius.md, borderWidth: 1.5, overflow: "hidden" },
  button: { width: 44, alignItems: "center", justifyContent: "center" },
  text: { fontFamily: pwaBarlow[700], fontSize: 13 },
});
