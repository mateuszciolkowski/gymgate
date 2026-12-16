import { StyleSheet, Text, View } from "react-native";
import type { ExerciseStatsResult } from "@/domain/stats";
import { formatNumber } from "@/domain/numberFormat";
import { fonts, typeScale, tabularNums, useTheme } from "@/theme";

/** "Ostatnio" / "Rekord" lines and the progression assistant's advice, above the sets. */
export function ExerciseInsights({
  number,
  stats,
  lastSetsSummary,
  lastFromStats = true,
  adviceCopy,
}: {
  number: number;
  stats?: ExerciseStatsResult;
  lastSetsSummary?: string;
  /** False on a machine without own previous sessions: "Ostatnio" from the all-machine stats would mislead (#304). */
  lastFromStats?: boolean;
  adviceCopy: { title: string; text: string } | null;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <>
      {stats ? (
        <View style={styles.summary}>
          {lastSetsSummary || lastFromStats ? (
            <Text style={[styles.summaryLine, tabularNums, { color: c.textMuted }]}>
              Ostatnio:{" "}
              <Text style={[styles.summaryValue, { color: c.textSub }]}>
                {lastSetsSummary ?? `${formatNumber(stats.lastWeight)} kg × ${stats.lastReps}`}
              </Text>
            </Text>
          ) : null}
          <Text style={[styles.summaryLine, tabularNums, { color: c.textMuted }]}>
            Rekord:{" "}
            <Text style={[styles.summaryValue, { color: c.a2 }]}>
              {formatNumber(stats.maxWeight)} kg × {stats.maxWeightReps}
            </Text>
          </Text>
        </View>
      ) : null}

      {adviceCopy ? (
        <View testID={`item-advice-${number}`} style={[styles.advice, { backgroundColor: c.surface2, borderColor: c.a1 }]}>
          <Text style={[styles.adviceTitle, { color: c.a2 }]}>{adviceCopy.title}</Text>
          <Text style={[styles.adviceText, { color: c.textSub }]}>{adviceCopy.text}</Text>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  summary: { marginTop: 8, marginBottom: 12, paddingHorizontal: 4, gap: 2 },
  summaryLine: { fontFamily: fonts.dmSans[400], fontSize: typeScale.label, lineHeight: 16.5 },
  summaryValue: { fontFamily: fonts.dmSans[600] },
  advice: { marginBottom: 12, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  adviceTitle: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
  adviceText: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 2 },
});
