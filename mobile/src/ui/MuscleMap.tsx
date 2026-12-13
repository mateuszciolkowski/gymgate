import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Body, { type Slug } from "react-native-body-highlighter";
import { loadOpacity, muscleLoad, type MuscleLoad } from "@/domain/muscleLoad";
import type { WorkoutItem } from "@/domain/types";
import { formatNumber } from "@/domain/numberFormat";
import { loadBodyGender } from "@/features/settings/progressionStore";
import { fonts, tabularNums, typeScale, useTheme } from "@/theme";
import { Icon } from "./icons";

const BODY_PARTS: Slug[] = [
  "abs", "adductors", "ankles", "biceps", "calves", "chest", "deltoids", "feet", "forearm", "gluteal", "hair", "hamstring",
  "hands", "head", "knees", "lower-back", "neck", "obliques", "quadriceps", "tibialis", "trapezius", "triceps", "upper-back",
];

/** `#rrggbb` mixed over an opaque `#rrggbb` (the drawing takes one fill per part, so the tint cannot be a second layer). */
function mix(top: string, under: string, opacity: number): string {
  const at = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(at(top, i) * opacity + at(under, i) * (1 - opacity))).join(",")})`;
}

interface MuscleMapProps {
  load: MuscleLoad;
  full?: number;
  hint?: string;
}

/** Front and back of the body with the trained parts tinted by their sets (`full` sets: full tint), and the sets per muscle group (#147, PWA MuscleMap). */
export function MuscleMap({ load, full, hint = "Serie na partię; poboczna liczy się jako pół serii." }: MuscleMapProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  if (load.groups.length === 0) return null;
  const gender = loadBodyGender();
  // Every part gets a colour: the drawing has its own dark grey for the parts left out (head, hands, feet).
  const data = BODY_PARTS.map((slug) => ({ slug, color: mix(c.a1, c.surface3, loadOpacity(load.parts[slug] ?? 0, full)) }));
  return (
    <View testID="muscle-map">
      <View style={styles.bodies} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {(["front", "back"] as const).map((side) => (
          <Body key={side} side={side} gender={gender} scale={0.55} data={data} defaultFill={c.surface3} border={c.borderMed} />
        ))}
      </View>
      <View style={styles.groups}>
        {load.groups.map((g) => (
          <Text key={g.value} style={[styles.group, tabularNums, { backgroundColor: c.surface3, color: c.textSub }]}>
            {g.label} <Text style={[styles.sets, { color: c.text }]}>{formatNumber(g.sets)}</Text>
          </Text>
        ))}
      </View>
      <Text style={[styles.hint, { color: c.textMuted }]}>{hint}</Text>
    </View>
  );
}

/** A small "Partie mięśni" button that shows `children` (a body map) under it (#147, PWA MusclesToggle); `wide` spans the screen (stats). */
export function MusclesToggle({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.toggleWrap}>
      <Pressable
        testID="muscle-map-toggle"
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={[
          styles.toggle,
          wide ? [styles.wide, { backgroundColor: c.surface }] : { backgroundColor: c.surface2 },
          { borderColor: c.border },
        ]}
      >
        <Icon name="user" color={wide ? c.text : c.textSub} />
        <Text style={[styles.toggleText, wide ? [styles.wideText, { color: c.text }] : { color: c.textSub }]}>Partie mięśni</Text>
        <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
          <Icon name="chevronDown" color={wide ? c.text : c.textSub} />
        </View>
      </Pressable>
      {open ? (
        <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.border }]}>
          {children}
        </View>
      ) : null}
    </View>
  );
}

/** The button with a map; nothing until a part is trained. */
export const MuscleMapToggle = (props: MuscleMapProps) =>
  props.load.groups.length === 0 ? null : <MusclesToggle><MuscleMap {...props} /></MusclesToggle>;

/** The toggle for a workout in progress or finished, counted from its items. */
export const WorkoutMuscleMap = ({ items }: { items: WorkoutItem[] }) => <MuscleMapToggle load={muscleLoad(items)} />;

const styles = StyleSheet.create({
  toggleWrap: { marginBottom: 16, alignItems: "flex-start" },
  toggle: { minHeight: 36, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1 },
  toggleText: { fontFamily: fonts.dmSans[600], fontSize: 12 },
  wide: { alignSelf: "stretch", minHeight: 48, gap: 8, paddingHorizontal: 16, borderRadius: 16 },
  wideText: { flex: 1, fontSize: 14 },
  panel: { alignSelf: "stretch", marginTop: 8, borderRadius: 16, borderWidth: 1, padding: 16 },
  bodies: { flexDirection: "row", justifyContent: "center", gap: 24 },
  groups: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6, marginTop: 12 },
  group: { fontFamily: fonts.dmSans[400], fontSize: typeScale.label, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, overflow: "hidden" },
  sets: { fontFamily: fonts.dmSans[700] },
  hint: { fontFamily: fonts.dmSans[400], fontSize: typeScale.label, textAlign: "center", marginTop: 8 },
});
