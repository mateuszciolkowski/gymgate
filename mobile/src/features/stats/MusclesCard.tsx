import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MUSCLE_PERIODS, type MuscleLoad } from "@/domain/muscleLoad";
import { loadBodyGender } from "@/features/settings/progressionStore";
import { fonts, useTheme } from "@/theme";
import { Button, MuscleMap, MusclesToggle } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";

/** "Partie mięśni" button with the body map of the last 7 or 30 days (#239, PWA MusclesCard); `loads` follow MUSCLE_PERIODS. Nothing when no part was trained in 30 days. */
export function MusclesCard({ loads }: { loads: MuscleLoad[] }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [index, setIndex] = useState(0);
  const load = loads[index]!;
  if (loads.every((l) => l.groups.length === 0)) return null;
  return (
    <MusclesToggle>
      <View style={styles.top}>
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
        <MuscleMap load={load} full={MUSCLE_PERIODS[index]!.full} gender={loadBodyGender()} />
      ) : (
        <View style={styles.empty}>
          <Text style={[styles.emptyText, { color: c.textSub }]}>W ostatnich 7 dniach bez treningu.</Text>
          <Button variant="secondary" testID="muscles-30" onPress={() => setIndex(1)}>
            Pokaż 30 dni
          </Button>
        </View>
      )}
    </MusclesToggle>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginBottom: 16 },
  toggle: { flexDirection: "row", padding: 2, borderRadius: 12, borderWidth: 1 },
  toggleBtn: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8 },
  toggleText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  empty: { alignItems: "center", gap: 8, paddingVertical: 16 },
  emptyText: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5, textAlign: "center" },
});
