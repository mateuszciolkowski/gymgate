import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { weeksWord } from "@/domain/formatters";
import { loadDeviceValue, saveDeviceValue } from "@/features/settings/progressionStore";
import { localDayNumber, streakHint, weekIndex, type WeeklyStreak, type WeekSummary } from "@/domain/weeklyStreak";
import { fonts, pwaBarlow, tabularNums, toBoxShadow, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { Enter } from "@/ui/motion";
import { WeekSegments, WeeksTimelineModal } from "./WeeksTimelineModal";

export const WEEK_SEEN_KEY = "weekGoalSeen";

/** Wide streak button at the top of the statistics; opens the timeline of weeks (PWA StreakButton). */
export function StreakButton({ streak, weeks }: { streak: WeeklyStreak; weeks: WeekSummary[] }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [open, setOpen] = useState(false);
  const done = streak.currentWeekDone;
  // The first look after reaching the week's goal shows the streak growing, once per week (#613, the same key as in the PWA).
  const week = String(weekIndex(localDayNumber(new Date())));
  const [celebrated, setCelebrated] = useState<string | null>(null);
  if (done && celebrated !== week && loadDeviceValue(WEEK_SEEN_KEY) !== week) setCelebrated(week);
  useEffect(() => {
    if (celebrated) saveDeviceValue(WEEK_SEEN_KEY, celebrated);
  }, [celebrated]);
  const motion = { play: celebrated !== null, replay: celebrated };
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
          <Enter from={{ scale: 0.7 }} ms={420} fade={0} delay={120} spring {...motion} style={[styles.icon, { backgroundColor: c.tagBg }]}>
            <Icon name="statFlame" size={22} color={c.a2} />
          </Enter>
          <View style={styles.flex}>
            <View style={styles.count}>
              <Enter from={{ y: 20 }} ms={300} fade={200} {...motion}>
                <Text style={[styles.value, display(900), tabularNums, { color: done ? c.a2 : c.text }]}>{streak.streak}</Text>
              </Enter>
              <Text style={[styles.unit, { color: c.text }]}>{`${weeksWord(streak.streak)} z rzędu`}</Text>
            </View>
            <Enter from={{ y: 6 }} ms={220} fade={180} delay={200} {...motion}>
              <Text testID="stat-card-hint" style={[styles.hint, { color: done ? c.a2 : c.textSub }]}>{streakHint(streak, weeks[0]!.goal)}</Text>
            </Enter>
          </View>
          <Icon name="chevronRight" size={16} strokeWidth={2.5} color={c.textMuted} />
        </View>
        <View style={styles.segments}>
          <WeekSegments week={weeks[0]!} fill={celebrated} />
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
