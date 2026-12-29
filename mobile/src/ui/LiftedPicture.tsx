import { useState } from "react";
import { useReducedMotion } from "react-native-reanimated";
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle } from "react-native";
import { bigWeight, compareLifted, type ThingId } from "@/domain/liftedKg";
import type { WeightUnit } from "@/domain/weightUnit";
import { fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Icon } from "./icons";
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

/** Quiet button in the summary of a finished workout; the comparison opens under it (PWA LiftedToggle). Nothing without load. */
export function LiftedToggle({ kg }: { kg: number }) {
  const c = useTheme().theme.colors;
  const [open, setOpen] = useState(false);
  if (kg <= 0) return null;
  return (
    <View>
      <Pressable
        testID="lifted-toggle"
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={[styles.toggle, { backgroundColor: c.surface, borderColor: c.border }]}
      >
        <Text style={[styles.toggleText, { color: c.text }]}>Podniesione kilogramy</Text>
        <Text style={[styles.toggleValue, tabularNums, { color: c.textSub }]}>{bigWeight(kg, "kg")}</Text>
        <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
          <Icon name="chevronDown" color={c.text} />
        </View>
      </Pressable>
      {open ? (
        <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.border }]}>
          <LiftedPicture kg={kg} unit="kg" />
        </View>
      ) : null}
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
  toggle: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1 },
  toggleText: { flex: 1, fontFamily: fonts.dmSans[600], fontSize: 14 },
  toggleValue: { fontFamily: fonts.dmSans[600], fontSize: 14 },
  panel: { marginTop: 8, borderRadius: 16, borderWidth: 1, padding: 16 },
});
