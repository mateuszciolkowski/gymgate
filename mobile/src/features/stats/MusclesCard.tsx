import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MUSCLE_PERIODS, type MuscleLoad } from "@/domain/muscleLoad";
import { fonts, toBoxShadow, useTheme } from "@/theme";
import { MuscleMap } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";

/** Body map of the last 7 or 30 days (#239, PWA MusclesCard); `loads` follow MUSCLE_PERIODS. Nothing when no part was trained in 30 days. */
export function MusclesCard({ loads }: { loads: MuscleLoad[] }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [index, setIndex] = useState(0);
  const load = loads[index]!;
  if (loads.every((l) => l.groups.length === 0)) return null;
  return (
    <View testID="stats-muscles" style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow) }]}>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Partie mięśni</Text>
        <View style={[styles.toggle, { backgroundColor: c.surface2, borderColor: c.border }]}>
          {MUSCLE_PERIODS.map((p, i) => (
            <Pressable
              key={p.days}
              hitSlop={HIT_SLOP_Y}
              accessibilityRole="button"
              accessibilityState={{ selected: i === index }}
              testID={`stats-muscles-${p.days}`}
              onPress={() => setIndex(i)}
              style={[styles.toggleBtn, i === index && { backgroundColor: c.surface, boxShadow: "0 1px 4px rgba(0,0,0,0.3)" }]}
            >
              <Text style={[styles.toggleText, { color: i === index ? c.text : c.textMuted }]}>{p.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {load.groups.length > 0 ? (
        <MuscleMap load={load} full={MUSCLE_PERIODS[index]!.full} />
      ) : (
        <Text style={[styles.empty, { color: c.textMuted }]}>Brak treningów w ostatnich 7 dniach.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 24 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  title: { flexShrink: 1, fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5, letterSpacing: -0.13 },
  toggle: { flexDirection: "row", padding: 2, borderRadius: 12, borderWidth: 1 },
  toggleBtn: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8 },
  toggleText: { fontFamily: fonts.dmSans[700], fontSize: 11, lineHeight: 16.5 },
  empty: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5, textAlign: "center", paddingVertical: 24 },
});
