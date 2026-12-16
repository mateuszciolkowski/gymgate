import { useEffect, useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { formatNumber } from "@/domain/numberFormat";
import { pwaBarlow, radius, tabularNums, useTheme } from "@/theme";
import { HIT_SLOP_Y } from "@/ui/touch";

const HOLD_DELAY_MS = 400;
const REPEAT_MS = 100;
/** A hold never runs on by itself: at most 3 s of repeats, then the finger has to press again (as in the PWA). */
const MAX_REPEATS = 30;

/** A tap fires once; holding fires again every 100 ms after 400 ms (#207, PWA StepButtons). Any end of the touch stops it. */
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
      hitSlop={HIT_SLOP_Y}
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
      <Text style={[styles.text, display(700), tabularNums, { color: c.textSub }]}>{text}</Text>
    </Pressable>
  );
}

/** −/+ under a set field: the weight step comes from the settings, reps step by 1 (#207). */
export function StepButtons({ what, step, unit = "", testID, onStep }: { what: string; step: number; unit?: string; testID: string; onStep: (delta: number) => void }) {
  const n = formatNumber(step);
  return (
    <View style={styles.row}>
      <HoldButton label={`Zmniejsz ${what} o ${n}${unit}`} text={`−${n}`} testID={`${testID}-minus`} onFire={() => onStep(-step)} />
      <HoldButton label={`Zwiększ ${what} o ${n}${unit}`} text={`+${n}`} testID={`${testID}-plus`} onFire={() => onStep(step)} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 4, marginTop: 4 },
  button: { flex: 1, height: 32, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  text: { fontFamily: pwaBarlow[700], fontSize: 14 },
});
