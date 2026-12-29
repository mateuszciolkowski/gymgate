import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { formatRest } from "@/domain/restTimer";
import { countView, GOAL_MARK, type SetCount } from "@/domain/setCount";
import { timeText, type TimeResult } from "@/domain/timedSets";
import { weightText, type WeightUnit } from "@/domain/weightUnit";
import { fonts, MAX_FONT_SCALE, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button, Icon, tourTarget } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";
import { useCountdownClock } from "./CountdownChip";

interface TimedSetRowProps {
  setNumber: number;
  /** "Seria 2 z 3"; past the planned sets just "Seria 4". */
  limit: number;
  /** The same set of the last workout; null the first time. */
  last: TimeResult | null;
  /** The weight in kg "Stop" saves with the time. */
  weight: number;
  /** The counter of this exercise, null when it does not run. */
  count: SetCount | null;
  /** "Licz czas" opens the step with the target. Missing in a finished workout: there a time is only typed. */
  onCount?: () => void;
  /** That step while it is open, in the place of the choices. */
  step?: ReactNode;
  onStop: () => void;
  onCancel: () => void;
  onOwn: () => void;
  /** The typing button keeps the `add-set-<n>` id, like SetChoiceRow. */
  ownTestID: string;
  unit?: WeightUnit;
}

/** The next set of an exercise measured in time (#591, ADR 128, PWA TimedSetRow), in the place of SetChoiceRow: count it or type it. */
export function TimedSetRow({ setNumber, limit, last, weight, count, onCount, step, onStop, onCancel, onOwn, ownTestID, unit = "kg" }: TimedSetRowProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View style={[styles.root, { borderColor: c.border }]} testID="timed-set">
      <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.title, tabularNums, { color: c.text }]}>
        {`Seria ${setNumber}${setNumber <= limit ? ` z ${limit}` : ""}`}
      </Text>
      {count ? (
        <Counter count={count} unit={unit} onStop={onStop} onCancel={onCancel} />
      ) : (
        <>
          {last ? (
            <Text testID="timed-last" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.line, tabularNums, { color: c.textSub }]}>{`Ostatnio ${timeText(last, unit)}`}</Text>
          ) : null}
          {step || <View {...tourTarget("set")} testID="set-choices" style={styles.choices}>
            {onCount ? (
              <Button size="lg" fullWidth testID="timed-count-open" onPress={onCount}>
                {`Licz czas${weight > 0 ? ` · ${weightText(weight, unit)}` : ""}`}
              </Button>
            ) : null}
            <Pressable testID={ownTestID} accessibilityRole="button" onPress={onOwn} style={({ pressed }) => [styles.quiet, pressed && styles.pressed]}>
              <Icon name="pencil" size={16} color={c.textSub} />
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.quietText, { color: c.textSub }]}>Wpisz czas</Text>
            </Pressable>
          </View>}
        </>
      )}
    </View>
  );
}

/** Up from 0:00. The bar fills towards the mark of the target; past it the counter goes on and says how much more. */
function Counter({ count, unit, onStop, onCancel }: { count: SetCount; unit: WeightUnit; onStop: () => void; onCancel: () => void }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const { time, fill, over } = countView(count, useCountdownClock(count.startedAt));
  return (
    <View style={styles.counter}>
      <View>
        <Text accessibilityRole="timer" testID="timed-count" maxFontSizeMultiplier={1} style={[styles.time, display(800), tabularNums, { color: over ? c.a2 : c.text }]}>{time}</Text>
        {over ? <Text testID="timed-over" maxFontSizeMultiplier={1} numberOfLines={1} style={[styles.over, tabularNums, { color: c.a2 }]}>{over}</Text> : null}
      </View>
      <View style={styles.bar} testID="timed-bar">
        <View style={[styles.track, { backgroundColor: c.surface3 }]}>
          <View style={[styles.fill, { width: `${fill * 100}%`, backgroundColor: c.a1 }]} />
        </View>
        <View style={[styles.mark, { backgroundColor: c.text }]} />
        <View style={styles.goal}>
          <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.goalText, tabularNums, { color: c.textSub }]}>{`cel ${formatRest(count.goal)}`}</Text>
        </View>
      </View>
      <Button size="lg" fullWidth testID="timed-stop" onPress={onStop} style={styles.stop}>
        Stop
      </Button>
      {count.weight > 0 ? <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.small, styles.weight, tabularNums, { color: c.textSub }]}>{`Zapisze się z ciężarem ${weightText(count.weight, unit)}`}</Text> : null}
      <Pressable testID="timed-cancel" accessibilityRole="button" onPress={onCancel} style={({ pressed }) => [styles.quiet, pressed && styles.pressed]}>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.quietText, { color: c.textSub }]}>Anuluj liczenie</Text>
      </Pressable>
    </View>
  );
}

const MARK = `${GOAL_MARK * 100}%` as const;

const styles = StyleSheet.create({
  root: { borderTopWidth: 1, paddingTop: 14 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 20 },
  line: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18, marginTop: 2 },
  choices: { gap: 8, marginTop: 10 },
  pressed: { transform: [{ scale: 0.98 }] },
  small: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 16 },
  quiet: { minHeight: 48, alignSelf: "stretch", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  quietText: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  counter: { alignItems: "center", marginTop: 4 },
  time: { fontFamily: pwaBarlow[800], fontSize: 60, lineHeight: 68 },
  over: { position: "absolute", left: "100%", bottom: 12, width: 80, marginLeft: 8, fontFamily: fonts.dmSans[700], fontSize: 17, lineHeight: 24 },
  bar: { alignSelf: "stretch", marginTop: 8 },
  track: { height: 12, borderRadius: 6, overflow: "hidden" },
  fill: { height: "100%" },
  mark: { position: "absolute", top: -4, height: 20, width: 3, marginLeft: -1.5, borderRadius: 1.5, left: MARK },
  // Centred under the mark: a box as wide as the space to the right of it, on both sides.
  goal: { position: "absolute", top: 20, left: `${(2 * GOAL_MARK - 1) * 100}%`, right: 0, alignItems: "center" },
  goalText: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
  stop: { marginTop: 38 },
  weight: { marginTop: 6 },
});
