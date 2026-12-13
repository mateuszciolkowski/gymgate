import { StyleSheet, Text, View } from "react-native";
import Body, { type Slug } from "react-native-body-highlighter";
import { loadOpacity, type MuscleLoad } from "@/domain/muscleLoad";
import { formatNumber } from "@/domain/numberFormat";
import { fonts, tabularNums, typeScale, useTheme } from "@/theme";

const BODY_PARTS: Slug[] = [
  "abs", "adductors", "ankles", "biceps", "calves", "chest", "deltoids", "feet", "forearm", "gluteal", "hair", "hamstring",
  "hands", "head", "knees", "lower-back", "neck", "obliques", "quadriceps", "tibialis", "trapezius", "triceps", "upper-back",
];

/** `#rrggbb` mixed over an opaque `#rrggbb` (the drawing takes one fill per part, so the tint cannot be a second layer). */
function mix(top: string, under: string, opacity: number): string {
  const at = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(at(top, i) * opacity + at(under, i) * (1 - opacity))).join(",")})`;
}

/** Front and back of the body with the trained parts tinted by their sets, and the sets per muscle group (#147, PWA MuscleMap). */
export function MuscleMap({ load }: { load: MuscleLoad }) {
  const { theme } = useTheme();
  const c = theme.colors;
  if (load.groups.length === 0) return null;
  // Every part gets a colour: the drawing has its own dark grey for the parts left out (head, hands, feet).
  const data = BODY_PARTS.map((slug) => ({ slug, color: mix(c.a1, c.surface3, loadOpacity(load.parts[slug] ?? 0)) }));
  return (
    <View testID="muscle-map">
      <View style={styles.bodies} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {(["front", "back"] as const).map((side) => (
          <Body key={side} side={side} gender="male" scale={0.55} data={data} defaultFill={c.surface3} border={c.borderMed} />
        ))}
      </View>
      <View style={styles.groups}>
        {load.groups.map((g) => (
          <Text key={g.value} style={[styles.group, tabularNums, { backgroundColor: c.surface3, color: c.textSub }]}>
            {g.label} <Text style={[styles.sets, { color: c.text }]}>{formatNumber(g.sets)}</Text>
          </Text>
        ))}
      </View>
      <Text style={[styles.hint, { color: c.textMuted }]}>Serie na partię; poboczna liczy się jako pół serii.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bodies: { flexDirection: "row", justifyContent: "center", gap: 24 },
  groups: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6, marginTop: 12 },
  group: { fontFamily: fonts.dmSans[400], fontSize: typeScale.label, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, overflow: "hidden" },
  sets: { fontFamily: fonts.dmSans[700] },
  hint: { fontFamily: fonts.dmSans[400], fontSize: typeScale.label, textAlign: "center", marginTop: 8 },
});
