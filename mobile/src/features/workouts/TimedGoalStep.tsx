import { useEffect, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { goalFieldError, MIN_GOAL_SECONDS, pressTimeKey, secondsToDigits, stepTime, TIME_STEP, timeDigits, timeFieldSeconds, timeFieldText } from "@/domain/setCount";
import { fonts, MAX_FONT_SCALE, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";
import { NumPad } from "./NumPad";
import { saveSetGoal } from "./setCountStore";
import { HoldButton } from "./StepField";

interface TimedGoalStepProps {
  /** The target in seconds to open with. */
  goal: number;
  workoutId: string;
  exerciseId: string;
  onStart: (seconds: number) => void;
  onCancel: () => void;
}

/** After "Licz czas" (#591, ADR 128, PWA TimedGoalStep): the target time first, in the same card; only "Start" counts. */
export function TimedGoalStep({ goal, workoutId, exerciseId, onStart, onCancel }: TimedGoalStepProps) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [digits, setDigits] = useState(() => secondsToDigits(goal));
  const [typing, setTyping] = useState(false);
  // The whole value is selected on entry, so the first key replaces it.
  const [selected, setSelected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shown = timeFieldText(digits);

  const change = (next: string) => {
    setDigits(next);
    setSelected(false);
    setError(null);
  };
  // From the value at that moment: a held button fires on with the function it started with.
  const step = (delta: number) => {
    setDigits((d) => stepTime(d, delta, MIN_GOAL_SECONDS));
    setError(null);
  };
  // Kept on the device, so a reload or another screen does not lose the target.
  useEffect(() => {
    if (!goalFieldError(digits)) saveSetGoal(workoutId, exerciseId, timeFieldSeconds(digits));
  }, [digits, workoutId, exerciseId]);
  const start = () => {
    const problem = goalFieldError(digits);
    if (problem) setError(problem);
    else onStart(timeFieldSeconds(digits));
  };

  return (
    <View testID="timed-goal-step" style={styles.root}>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.label, { color: c.textSub }]}>Cel (min:s)</Text>
      <TextInput
        testID="timed-goal"
        accessibilityLabel="Cel (min:s)"
        maxFontSizeMultiplier={1}
        showSoftInputOnFocus={false}
        keyboardType="number-pad"
        value={shown}
        placeholder="0:00"
        placeholderTextColor={c.textMuted}
        selectionColor={c.a1}
        {...(typing && { selection: { start: selected ? 0 : shown.length, end: shown.length } })}
        onFocus={() => {
          setTyping(true);
          setSelected(true);
        }}
        onBlur={() => setTyping(false)}
        onChangeText={(text) => change(timeDigits(text))}
        style={[styles.time, display(800), tabularNums, { color: c.text, backgroundColor: c.bg, borderColor: typing ? c.a1 : c.border }]}
      />
      {error ? <Text accessibilityRole="alert" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.error, { color: c.error }]}>{error}</Text> : null}
      {typing ? (
        <NumPad decimal={false} onKey={(key) => change(pressTimeKey(digits, key, selected))} />
      ) : (
        <View style={styles.steps}>
          <HoldButton label={`Zmniejsz cel o ${TIME_STEP} s`} text={`−${TIME_STEP} s`} testID="timed-goal-minus" onFire={() => step(-TIME_STEP)} />
          <HoldButton label={`Zwiększ cel o ${TIME_STEP} s`} text={`+${TIME_STEP} s`} testID="timed-goal-plus" onFire={() => step(TIME_STEP)} />
        </View>
      )}
      <Button size="lg" fullWidth testID="timed-start" onPress={start} style={styles.start}>
        Start
      </Button>
      <Pressable testID="timed-goal-cancel" accessibilityRole="button" onPress={onCancel} style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.cancelText, { color: c.textSub }]}>Anuluj</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: 8 },
  label: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 18, textAlign: "center" },
  time: { alignSelf: "center", width: 216, height: 80, paddingVertical: 0, paddingHorizontal: 0, marginVertical: 8, borderWidth: 2, borderRadius: 16, textAlign: "center", fontFamily: pwaBarlow[800], fontSize: 60 },
  error: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 18, textAlign: "center", marginBottom: 8 },
  steps: { flexDirection: "row", gap: 8, width: 216, alignSelf: "center" },
  start: { marginTop: 16 },
  cancel: { minHeight: 48, alignItems: "center", justifyContent: "center" },
  cancelText: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  pressed: { transform: [{ scale: 0.98 }] },
});
