import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { formatNumber } from "@/domain/numberFormat";
import { fonts, MAX_FONT_SCALE, pwaBarlow, radius, tabularNums, useTheme } from "@/theme";
import { useReducedMotion } from "react-native-reanimated";
import { Enter } from "@/ui/motion";
import { useLowWindow } from "./NumPad";

/** How far a number travels when it changes. */
const ROLL = 40;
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
  /** The text in the input: on a step, or when `unit` changes, it rolls away while the new one comes (#613). */
  shown: string;
  /** The input. */
  children: ReactNode;
}

/** A big set field with − and + under it (ADR 094, PWA StepField): the weight step comes from the settings, reps step by 1 (#207). */
export function StepField({ label, what, step, unit = "", testID, active, onStep, shown, children }: StepFieldProps) {
  const reduced = useReducedMotion();
  const [roll, setRoll] = useState({ n: 0, dir: 1, old: "" });
  const [last, setLast] = useState({ unit, shown });
  if (last.unit !== unit || last.shown !== shown) {
    setLast({ unit, shown });
    if (last.unit !== unit) setRoll((r) => ({ n: r.n + 1, dir: shown.length >= last.shown.length ? 1 : -1, old: last.shown }));
  }
  // A held button keeps firing the function of its first tap, so the text of the moment comes from a ref.
  const current = useRef(shown);
  useLayoutEffect(() => {
    current.current = shown;
  }, [shown]);
  const move = (delta: number) => {
    const old = current.current;
    setRoll((r) => ({ n: r.n + 1, dir: Math.sign(delta), old }));
    onStep(delta);
  };
  const { theme, display } = useTheme();
  const c = theme.colors;
  const low = useLowWindow();
  const n = formatNumber(step);
  return (
    <View style={styles.root}>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.label, { color: c.textSub }]}>{label}</Text>
      <View style={[styles.field, low && styles.fieldLow, { backgroundColor: c.bg, borderColor: active ? c.a1 : c.border }]}>
        <Enter from={{ y: roll.dir * ROLL }} ms={150} fade={150} play={false} replay={roll.n} style={styles.flex}>
          {children}
        </Enter>
        {roll.n > 0 && !reduced ? (
          <Enter key={roll.n} leave from={{ y: -roll.dir * ROLL }} ms={150} fade={150} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.old]}>
            <Text maxFontSizeMultiplier={1} style={[styles.oldText, low && styles.oldTextLow, display(800), tabularNums, { color: c.text }]}>{roll.old}</Text>
          </Enter>
        ) : null}
      </View>
      <View style={styles.steps}>
        <HoldButton label={`Zmniejsz ${what} o ${n}${unit}`} text={`−${n}`} testID={`${testID}-minus`} onFire={() => move(-step)} />
        <HoldButton label={`Zwiększ ${what} o ${n}${unit}`} text={`+${n}`} testID={`${testID}-plus`} onFire={() => move(step)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minWidth: 0, gap: 8 },
  label: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 16, textAlign: "center" },
  field: { height: 64, borderRadius: 16, borderWidth: 2, overflow: "hidden" },
  fieldLow: { height: 54 },
  flex: { flex: 1 },
  old: { alignItems: "center", justifyContent: "center" },
  oldText: { fontFamily: pwaBarlow[800], fontSize: 36 },
  oldTextLow: { fontSize: 28 },
  steps: { flexDirection: "row", gap: 8 },
  button: { flex: 1, height: 44, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  text: { fontFamily: pwaBarlow[700], fontSize: 16 },
});
