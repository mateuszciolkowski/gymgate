import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { weeksWord } from "@/domain/formatters";
import { streakHint, type WeeklyStreak, type WeekSummary } from "@/domain/weeklyStreak";
import { fonts, pwaBarlow, tabularNums, toBoxShadow, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { WeekSegments, WeeksTimelineModal } from "./WeeksTimelineModal";

/** Wide streak button at the top of the statistics; opens the timeline of weeks (PWA StreakButton). */
export function StreakButton({ streak, weeks }: { streak: WeeklyStreak; weeks: WeekSummary[] }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [open, setOpen] = useState(false);
  const done = streak.currentWeekDone;
  return (
    <>
      <Pressable
        testID="stat-card-Seria"
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow), transform: [{ scale: pressed ? 0.98 : 1 }] },
        ]}
      >
        <View style={styles.row}>
          <View style={[styles.icon, { backgroundColor: c.tagBg }]}>
            <Icon name="statFlame" size={22} color={c.a2} />
          </View>
          <View style={styles.flex}>
            <View style={styles.count}>
              <Text style={[styles.value, display(900), tabularNums, { color: done ? c.a2 : c.text }]}>{streak.streak}</Text>
              <Text style={[styles.unit, { color: c.text }]}>{`${weeksWord(streak.streak)} z rzędu`}</Text>
            </View>
            <Text testID="stat-card-hint" style={[styles.hint, { color: done ? c.a2 : c.textSub }]}>{streakHint(streak, weeks[0]!.goal)}</Text>
          </View>
          <Icon name="chevronRight" size={16} strokeWidth={2.5} color={c.textMuted} />
        </View>
        <View style={styles.segments}>
          <WeekSegments week={weeks[0]!} />
        </View>
      </Pressable>
      <WeeksTimelineModal isOpen={open} weeks={weeks} onClose={() => setOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  flex: { flex: 1, minWidth: 0 },
  count: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  value: { fontFamily: pwaBarlow[900], fontSize: 28, lineHeight: 30 },
  unit: { flexShrink: 1, fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 20 },
  hint: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 2 },
  segments: { marginTop: 12 },
});
