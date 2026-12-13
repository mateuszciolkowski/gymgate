import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { muscleLoad } from "@/domain/muscleLoad";
import { formatNumber } from "@/domain/numberFormat";
import type { WorkoutItem } from "@/domain/types";
import { fonts, tabularNums, toBoxShadow, useTheme } from "@/theme";
import { Icon, MuscleMap } from "@/ui";

/** "Partie mięśni" in the workout (#147, PWA WorkoutMusclesCard): the most trained groups, the body map after a tap. Hidden until a set is logged. */
export function WorkoutMusclesCard({ items }: { items: WorkoutItem[] }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [open, setOpen] = useState(false);
  const load = muscleLoad(items);
  if (load.groups.length === 0) return null;
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow) }]}>
      <Pressable
        testID="workout-muscles"
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={styles.row}
      >
        <Text style={[styles.title, { color: c.text }]}>Partie mięśni</Text>
        <Text numberOfLines={1} style={[styles.top, tabularNums, { color: c.textSub }]}>
          {open ? "" : load.groups.slice(0, 3).map((g) => `${g.label} ${formatNumber(g.sets)}`).join(" · ")}
        </Text>
        <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
          <Icon name="chevronDown" color={c.textMuted} />
        </View>
      </Pressable>
      {open ? <View style={styles.body}><MuscleMap load={load} /></View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, marginBottom: 16 },
  row: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 13 },
  top: { flex: 1, textAlign: "right", fontFamily: fonts.dmSans[400], fontSize: 12 },
  body: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16 },
});
