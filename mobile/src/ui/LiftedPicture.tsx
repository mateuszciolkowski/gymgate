import { useReducedMotion } from "react-native-reanimated";
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from "react-native";
import { bigWeight, compareLifted, type ThingId } from "@/domain/liftedKg";
import type { WeightUnit } from "@/domain/weightUnit";
import { fonts, pwaBarlow, tabularNums, typeScale, useTheme } from "@/theme";
import { Enter } from "./motion";
import { ThingPicture } from "./ThingPicture";

/** The number whose characters come up one after another (#613). The real text keeps the place and is what a screen reader reads. */
function RollingNumber({ children: text, style }: { children: string; style: StyleProp<TextStyle> }) {
  const reduced = useReducedMotion();
  if (reduced) return <Text style={style}>{text}</Text>;
  return (
    <View>
      <Text style={[style, styles.unseen]}>{text}</Text>
      <View key={text} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.digits]}>
        {[...text].map((char, i) => (
          <Enter key={i} from={{ y: 40 }} ms={420} fade={260} delay={i * 60}>
            <Text style={style}>{char}</Text>
          </Enter>
        ))}
      </View>
    </View>
  );
}

/** The lifted kilograms as one number, one drawing and one sentence (#598, ADR 119, PWA LiftedPicture). */
export function LiftedPicture({ kg, unit, thing: id }: { kg: number; unit: WeightUnit; thing?: ThingId }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const { thing, text, note } = compareLifted(kg, unit, id);
  return (
    <View testID="lifted-picture" style={styles.picture}>
      <RollingNumber style={[styles.kg, display(900), tabularNums, { color: c.text }]}>{bigWeight(kg, unit)}</RollingNumber>
      <View style={styles.drawing}>
        <ThingPicture thing={thing} width={232} />
      </View>
      <Text testID="lifted-text" style={[styles.text, { color: c.text }]}>{text}</Text>
      <Text style={[styles.note, { color: c.textSub }]}>{note}</Text>
    </View>
  );
}

/** The lifted kilograms in the summary of a finished workout, with the drawing at once (#660, ADR 143, PWA LiftedRow). Nothing without load. */
export function LiftedRow({ kg }: { kg: number }) {
  const c = useTheme().theme.colors;
  if (kg <= 0) return null;
  const { thing, text } = compareLifted(kg, "kg");
  return (
    <View testID="lifted-row" style={[styles.row, { backgroundColor: c.surface2 }]}>
      <ThingPicture thing={thing} width={72} />
      <View style={styles.rowMain}>
        <Text style={[styles.rowLabel, { color: c.textMuted }]}>Podniesione kilogramy</Text>
        <Text style={[styles.rowKg, tabularNums, { color: c.text }]}>{bigWeight(kg, "kg")}</Text>
        <Text testID="lifted-text" style={[styles.rowText, { color: c.textSub }]}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  picture: { alignItems: "center" },
  kg: { fontFamily: pwaBarlow[900], fontSize: 36, lineHeight: 40 },
  unseen: { opacity: 0 },
  digits: { flexDirection: "row", justifyContent: "center", overflow: "hidden" },
  drawing: { marginVertical: 16 },
  text: { fontFamily: fonts.dmSans[700], fontSize: 17, lineHeight: 23, textAlign: "center" },
  note: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19, textAlign: "center", marginTop: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 12, padding: 12 },
  rowMain: { flex: 1, minWidth: 0 },
  rowLabel: { fontFamily: fonts.dmSans[700], fontSize: typeScale.label },
  rowKg: { fontFamily: fonts.dmSans[700], fontSize: 20, marginTop: 2 },
  rowText: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
});
