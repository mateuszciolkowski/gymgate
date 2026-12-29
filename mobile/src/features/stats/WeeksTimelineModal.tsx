import { ScrollView, StyleSheet, Text, View } from "react-native";
import { workoutsWord } from "@/domain/formatters";
import type { WeekSummary } from "@/domain/weeklyStreak";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Icon, Modal } from "@/ui";
import { Enter } from "@/ui/motion";

/** One segment per workout of the week's goal, filled for each one done. */
export function WeekSegments({ week, fill = null }: { week: WeekSummary; /** Fills the last segment of the goal again for each new value (#613). */ fill?: string | null }) {
  const c = useTheme().theme.colors;
  return (
    <View style={styles.segments}>
      {Array.from({ length: week.goal }, (_, i) => (
        <View key={i} style={[styles.segment, { backgroundColor: c.surface3 }]}>
          <Enter from={{ scaleX: 0 }} ms={300} fade={0} play={fill !== null && i === week.goal - 1} replay={i === week.goal - 1 && fill} style={[styles.filled, i < week.count && { backgroundColor: c.a1 }]} />
        </View>
      ))}
    </View>
  );
}

/** Timeline of weeks, newest first: workouts done and the goal each week had (#257, ADR 021; PWA WeeksTimelineModal). */
export function WeeksTimelineModal({ isOpen, weeks, onClose }: { isOpen: boolean; weeks: WeekSummary[]; onClose: () => void }) {
  const c = useTheme().theme.colors;
  const met = weeks.filter((w) => w.count >= w.goal).length;
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Tydzień po tygodniu" subtitle={`Cel osiągnięty: ${met} z ${weeks.length} tyg.`}>
      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {weeks.map((week, i) => {
          const done = week.count >= week.goal;
          const last = i === weeks.length - 1;
          const goalChanged = !last && weeks[i + 1]!.goal !== week.goal;
          const text = `${week.count} z ${week.goal}`;
          const change = `Od tego tygodnia cel: ${week.goal} ${workoutsWord(week.goal)}`;
          return (
            <View
              key={week.label}
              accessible
              accessibilityLabel={`${week.label}: ${text}${done ? ", cel osiągnięty" : ""}${goalChanged ? `. ${change}` : ""}`}
              style={styles.week}
            >
              <View style={styles.axis}>
                <View
                  style={[styles.node, { backgroundColor: done ? c.btnBg : c.surface2, borderColor: done || i === 0 ? c.a1 : c.borderMed }]}
                >
                  {done ? (
                    <Icon name="check" size={14} strokeWidth={3} color={c.onAccent} />
                  ) : (
                    <Text style={[styles.nodeText, tabularNums, { color: c.textMuted }]}>{week.count}</Text>
                  )}
                </View>
                {last ? null : <View style={[styles.line, { backgroundColor: c.borderMed }]} />}
              </View>
              <View style={[styles.body, last && styles.lastBody]}>
                <View style={styles.row}>
                  <Text style={[styles.label, { color: c.text }]}>
                    {week.label}
                    {i === 0 ? <Text style={[styles.now, { color: c.textMuted }]}> · ten tydzień</Text> : null}
                  </Text>
                  <Text style={[styles.count, tabularNums, { color: done ? c.a2 : c.textSub }]}>{text}</Text>
                </View>
                <WeekSegments week={week} />
                {goalChanged ? <Text style={[styles.change, { color: c.textMuted }]}>{change}</Text> : null}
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
  week: { flexDirection: "row", gap: 12 },
  axis: { alignItems: "center" },
  node: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  nodeText: { fontFamily: fonts.dmSans[700], fontSize: 12 },
  line: { width: 2, flex: 1 },
  body: { flex: 1, minWidth: 0, paddingTop: 4, paddingBottom: 20, gap: 8 },
  lastBody: { paddingBottom: 0 },
  row: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 },
  label: { flexShrink: 1, fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19 },
  now: { fontFamily: fonts.dmSans[400], fontSize: 12 },
  count: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19 },
  segments: { flexDirection: "row", gap: 4 },
  segment: { flex: 1, height: 6, borderRadius: 3, overflow: "hidden" },
  filled: { flex: 1, borderRadius: 3 },
  change: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
});
