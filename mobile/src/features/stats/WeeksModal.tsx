import { ScrollView, StyleSheet, Text, View } from "react-native";
import { workoutsWord } from "@/domain/formatters";
import type { WeekSummary } from "@/domain/weeklyStreak";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Modal } from "@/ui";

/** Workouts done in each week, next to the weekly goal (#257; PWA WeeksModal). Opened from the "Seria" tile. */
export function WeeksModal({ isOpen, weeks, goal, onClose }: { isOpen: boolean; weeks: WeekSummary[]; goal: number; onClose: () => void }) {
  const c = useTheme().theme.colors;
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Tydzień po tygodniu" subtitle={`Cel: ${goal} ${workoutsWord(goal)} w tygodniu`}>
      <ScrollView style={styles.list} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {weeks.map(({ label, count }, i) => {
          const done = count >= goal;
          const text = goal > 1 ? `${count} z ${goal}` : `${count} ${workoutsWord(count)}`;
          return (
            <View key={label} accessible accessibilityLabel={`${label}: ${text}${done ? ", cel osiągnięty" : ""}`} style={[styles.week, { backgroundColor: c.surface2, borderColor: c.border }]}>
              <View style={styles.row}>
                <Text style={[styles.label, { color: c.text }]}>
                  {label}
                  {i === 0 ? <Text style={[styles.now, { color: c.textMuted }]}> · ten tydzień</Text> : null}
                </Text>
                <Text style={[styles.count, tabularNums, { color: done ? c.a2 : c.textSub }]}>{`${text}${done ? " ✓" : ""}`}</Text>
              </View>
              <View style={[styles.track, { backgroundColor: c.surface3 }]}>
                <View style={[styles.bar, { width: `${Math.min(count / goal, 1) * 100}%`, backgroundColor: c.a1 }]} />
              </View>
            </View>
          );
        })}
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 0 },
  content: { gap: 8 },
  week: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12 },
  row: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 },
  label: { flexShrink: 1, fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19 },
  now: { fontFamily: fonts.dmSans[400], fontSize: 12 },
  count: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19 },
  track: { height: 6, borderRadius: 3, marginTop: 8, overflow: "hidden" },
  bar: { height: 6, borderRadius: 3 },
});
