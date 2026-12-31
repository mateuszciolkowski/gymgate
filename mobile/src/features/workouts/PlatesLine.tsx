import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { G, Rect } from "react-native-svg";
import { formatNumber } from "@/domain/numberFormat";
import { BARBELL, barKey, barOf, BARS, drawnPlates, platesLabel, platesPerSide } from "@/domain/plates";
import { ChoiceModal } from "@/features/settings/ChoiceModal";
import { loadDeviceValue, saveDeviceValue } from "@/features/settings/progressionStore";
import { fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { ScaledText as Text } from "@/ui/ScaledText";
import { HIT_SLOP_Y } from "@/ui/touch";

/** The barbell to load for the offered weights, in kg (#588, ADR 171, PWA PlatesLine); the bar is changed once for the exercise. */
export function PlatesLine({ exercise, weights }: { exercise: { id: string; name: string }; weights: number[] }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [bar, setBar] = useState(() => barOf(exercise.name, loadDeviceValue(barKey(exercise.id))));
  const [picked, setPicked] = useState<number | null>(null);
  const [choosing, setChoosing] = useState(false);
  if (!weights.length) return null;
  // After a set the buttons offer other weights; then the first one is shown again.
  const weight = weights.find((w) => w === picked) ?? weights[0]!;
  const { title, note } = platesLabel(weight, bar);
  return (
    <View testID="plates" style={[styles.root, { borderTopColor: c.border }]}>
      {/* One short block: the workout must fit on a phone without scrolling. */}
      <View style={styles.head}>
        {weights.length > 1 ? (
          <View style={styles.weights}>
            {weights.map((w) => (
              <Pressable
                key={w}
                hitSlop={HIT_SLOP_Y}
                accessibilityRole="button"
                accessibilityState={{ selected: w === weight }}
                testID={`plates-${w}`}
                onPress={() => setPicked(w)}
                style={[styles.weight, w === weight && { backgroundColor: c.surface3 }]}
              >
                <Text style={[styles.weightText, tabularNums, { color: w === weight ? c.text : c.textSub }]}>{formatNumber(w)} kg</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <Text style={[styles.weightText, { color: c.textSub }]}>Talerze</Text>
        )}
        <Pressable accessibilityRole="button" testID="plates-bar" hitSlop={HIT_SLOP_Y} onPress={() => setChoosing(true)} style={styles.change}>
          <Text style={[styles.note, tabularNums, { color: c.textSub }]}>
            Gryf {formatNumber(bar)} kg, <Text style={styles.underline}>zmień</Text>
          </Text>
        </Pressable>
      </View>
      <Barbell plates={platesPerSide(weight, bar)?.plates ?? []} />
      <Text testID="plates-label" accessibilityLiveRegion="polite" style={[styles.note, styles.label, tabularNums, { color: c.textSub }]}>
        <Text style={[styles.title, display(800), { color: c.text }]}>{title}</Text>
        {note ? ` ${note}` : null}
      </Text>
      {choosing ? (
        <ChoiceModal
          title="Ile waży gryf?"
          subtitle={`W kilogramach, dla: ${exercise.name}`}
          options={BARS.map((b) => ({ value: b, label: formatNumber(b) }))}
          value={bar}
          testIDPrefix="bar"
          onClose={() => setChoosing(false)}
          onSave={(next) => {
            saveDeviceValue(barKey(exercise.id), String(next));
            setBar(next);
            setChoosing(false);
          }}
        />
      ) : null}
    </View>
  );
}

/** The whole barbell from the front, the same plates on both ends. */
function Barbell({ plates }: { plates: number[] }) {
  const c = useTheme().theme.colors;
  const drawn = drawnPlates(plates);
  const mid = BARBELL.height / 2;
  const end = BARBELL.width / 2;
  const out = drawn.length ? drawn.at(-1)!.x + drawn.at(-1)!.w + 2 : 0;
  return (
    <View testID="barbell" style={styles.barbell} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox={`0 0 ${BARBELL.width} ${BARBELL.height}`}>
        <G transform={`translate(${end} 0)`}>
          <Rect x={-BARBELL.grip} y={mid - 3} width={BARBELL.grip * 2} height={6} fill={c.textMuted} />
          {[-1, 1].map((s) => (
            <G key={s} transform={`scale(${s} 1)`}>
              <Rect x={BARBELL.grip} y={mid - 5} width={end - BARBELL.grip - 2} height={10} rx={3} fill={c.surface3} />
              <Rect x={BARBELL.grip - 1} y={mid - 9} width={6} height={18} rx={2} fill={c.textMuted} />
              {drawn.map((p, i) => (
                <G key={i}>
                  <Rect x={p.x} y={mid - p.h / 2} width={p.w} height={p.h} rx={Math.min(3.5, p.w / 2)} fill={c.a1} />
                  <Rect x={p.x + p.w * 0.62} y={mid - p.h / 2 + 4} width={p.w * 0.2} height={p.h - 8} rx={1} fill={c.onAccent} fillOpacity={0.22} />
                </G>
              ))}
              {out > 0 && <Rect x={out} y={mid - 8} width={5} height={16} rx={2} fill={c.textSub} />}
            </G>
          ))}
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: 4, paddingTop: 8, borderTopWidth: 1 },
  head: { minHeight: 32, flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 8 },
  weights: { flexDirection: "row", gap: 4 },
  weight: { minHeight: 32, paddingHorizontal: 10, borderRadius: 8, justifyContent: "center" },
  weightText: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 18 },
  barbell: { height: 56 },
  label: { marginTop: 4, lineHeight: 24, textAlign: "center" },
  title: { fontFamily: pwaBarlow[800], fontSize: 20, lineHeight: 24 },
  note: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
  change: { minHeight: 32, justifyContent: "center" },
  underline: { textDecorationLine: "underline" },
});
