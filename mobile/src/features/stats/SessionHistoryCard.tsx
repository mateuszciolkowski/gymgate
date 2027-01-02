import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { sessionTimeline } from "@/domain/sessionTimeline";
import { fonts, tabularNums, toBoxShadow, useTheme } from "@/theme";
import { HIT_SLOP_Y } from "@/ui/touch";
import { useStatsUnit } from "@/features/settings/weightUnitStore";

/** Sessions per page; "Pokaż więcej" adds another page. */
const SESSIONS_PAGE = 12;

/** "Ostatnie treningi" of one exercise as a month timeline (ADR 064, PWA SessionHistoryCard); own statistics and the coach's view of a trainee. */
export function SessionHistoryCard({ rows, exerciseId, gymOf, order: chosen }: { rows: Parameters<typeof sessionTimeline>[0]; exerciseId: string; gymOf: (workoutId: string) => string | null; /** Chosen elsewhere on the screen: no switch here. */ order?: "desc" | "asc" }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [own, setOrder] = useState<"desc" | "asc">("desc");
  const order = chosen ?? own;
  const [shownSessions, setShownSessions] = useState(SESSIONS_PAGE);
  const unit = useStatsUnit();
  const timeline = useMemo(() => sessionTimeline(rows, exerciseId, { order, limit: shownSessions, gymOf, unit }), [rows, exerciseId, order, shownSessions, gymOf, unit]);
  return (
    <View
      style={[
        styles.table,
        { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow) },
      ]}
    >
      <View style={[styles.tableHead, { borderBottomColor: c.border }]}>
        <Text style={[styles.tableTitle, { color: c.textMuted }]}>Ostatnie treningi</Text>
        {chosen ? null : <View style={[styles.sort, { backgroundColor: c.surface2 }]}>
          {(["desc", "asc"] as const).map((dir) => (
            <Pressable
              hitSlop={HIT_SLOP_Y}
              key={dir}
              accessibilityRole="button"
              accessibilityState={{ selected: order === dir }}
              testID={`stats-order-${dir}`}
              onPress={() => setOrder(dir)}
              style={[styles.sortBtn, order === dir && { backgroundColor: c.a1 }]}
            >
              <Text
                style={[styles.sortText, { color: order === dir ? c.onAccent : c.textMuted }]}
              >
                {dir === "desc" ? "Najnowsze" : "Najstarsze"}
              </Text>
            </Pressable>
          ))}
        </View>}
      </View>
      {timeline.months.map((month) => (
        <View key={month.key} testID="session-month">
          <View style={styles.monthHead}>
            <Text style={[styles.monthLabel, { color: c.textSub }]}>{month.label}</Text>
            <View style={[styles.monthRule, { backgroundColor: c.border }]} />
          </View>
          {month.sessions.map((session, i) => (
            <View key={session.workoutId} testID="stats-session" style={styles.session}>
              <View style={styles.rail}>
                <View style={[styles.railLine, { backgroundColor: i === 0 ? "transparent" : c.borderMed }]} />
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: session.change === "up" ? c.a1 : session.change === "down" ? c.error : c.borderMed },
                  ]}
                />
                <View style={[styles.railLine, { backgroundColor: i === month.sessions.length - 1 ? "transparent" : c.borderMed }]} />
              </View>
              <View style={styles.sessionBody}>
                <View style={styles.sessionHead}>
                  <Text style={[styles.sessionDate, { color: c.textMuted }]}>{session.day}</Text>
                  {session.change === "up" || session.change === "down" ? (
                    <Text
                      accessibilityLabel={session.change === "up" ? "cięższa niż poprzednio" : "lżejsza niż poprzednio"}
                      style={[styles.change, { color: session.change === "up" ? c.a1 : c.error }]}
                    >
                      {session.change === "up" ? "▲" : "▼"}
                    </Text>
                  ) : null}
                  {session.gym ? (
                    <Text testID="session-gym" numberOfLines={1} style={[styles.gymBadge, { backgroundColor: c.surface2, color: c.textSub }]}>
                      {session.gym}
                    </Text>
                  ) : null}
                </View>
                <Text style={[styles.sessionSets, { color: c.text }, tabularNums]}>{session.sets}</Text>
              </View>
            </View>
          ))}
        </View>
      ))}
      {timeline.total > shownSessions ? (
        <Pressable
          accessibilityRole="button"
          testID="sessions-more"
          onPress={() => setShownSessions((n) => n + SESSIONS_PAGE)}
          style={[styles.more, { borderTopColor: c.border }]}
        >
          <Text style={[styles.moreText, { color: c.a1 }]}>Pokaż więcej ({timeline.total - shownSessions})</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  table: { borderRadius: 16, borderWidth: 1, marginBottom: 24, overflow: "hidden" },
  tableHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  tableTitle: {
    fontFamily: fonts.dmSans[700],
    fontSize: 12,
    lineHeight: 18,
  },
  sort: { flexDirection: "row", padding: 2, borderRadius: 8 },
  sortBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  sortText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  session: { flexDirection: "row", gap: 12, paddingHorizontal: 16 },
  rail: { width: 12, alignItems: "center" },
  railLine: { width: 1, flex: 1 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  sessionBody: { flex: 1, minWidth: 0, paddingVertical: 8 },
  sessionHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  sessionDate: { fontFamily: fonts.dmSans[600], fontSize: 12, lineHeight: 18 },
  change: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 16 },
  gymBadge: { fontFamily: fonts.dmSans[600], fontSize: 12, lineHeight: 16, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: "hidden", flexShrink: 1 },
  monthHead: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  monthLabel: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  monthRule: { flex: 1, height: 1 },
  more: { borderTopWidth: 1, paddingVertical: 12, alignItems: "center" },
  moreText: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 18 },
  sessionSets: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 20 },
});
