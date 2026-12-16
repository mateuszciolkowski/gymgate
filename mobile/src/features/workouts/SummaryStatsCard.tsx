import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SUMMARY_STAT_IDS, SUMMARY_STAT_NAMES, SUMMARY_STATS_COUNT, type SummaryStat, type SummaryStatId } from "@/domain/summaryStats";
import { loadSummaryStats, saveSummaryStats } from "@/features/settings/progressionStore";
import { fonts, tabularNums, toBoxShadow, useTheme } from "@/theme";
import { Button, Modal } from "@/ui";

/** Summary card on top of Treningi: the 3 stats chosen on this device; a tap opens the picker (PWA SummaryStatsCard). */
export function SummaryStatsCard({ stats }: { stats: Record<SummaryStatId, SummaryStat> }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [chosen, setChosen] = useState(loadSummaryStats);
  const [picking, setPicking] = useState<SummaryStatId[] | null>(null);

  const toggle = (id: SummaryStatId) =>
    setPicking((p) => (!p ? p : p.includes(id) ? p.filter((x) => x !== id) : p.length < SUMMARY_STATS_COUNT ? [...p, id] : p));
  const done = () => {
    if (picking?.length !== SUMMARY_STATS_COUNT) return;
    saveSummaryStats(picking);
    setChosen(picking);
    setPicking(null);
  };
  const full = (picking?.length ?? 0) >= SUMMARY_STATS_COUNT;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Zmień statystyki"
        testID="summary-stats"
        onPress={() => setPicking(chosen)}
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow), transform: [{ scale: pressed ? 0.99 : 1 }] },
        ]}
      >
        {chosen.map((id, i) => (
          <View key={id} testID={`summary-stat-${id}`} style={[styles.slot, i > 0 && [styles.slotDivided, { borderLeftColor: c.border }]]}>
            <Text numberOfLines={1} style={[styles.label, { color: c.textMuted }]}>
              {stats[id].label}
            </Text>
            <Text numberOfLines={1} style={[styles.value, tabularNums, { color: c.text }]}>
              {stats[id].value}
            </Text>
            <Text numberOfLines={1} style={[styles.unit, { color: c.textMuted }]}>
              {stats[id].unit || " "}
            </Text>
          </View>
        ))}
      </Pressable>

      <Modal isOpen={picking !== null} onClose={() => setPicking(null)} title="Wybierz statystyki" subtitle="Zaznacz 3, w kolejności na karcie">
        <ScrollView style={styles.options} contentContainerStyle={styles.optionsContent}>
          {SUMMARY_STAT_IDS.map((id) => {
            const order = picking?.indexOf(id) ?? -1;
            const disabled = order < 0 && full;
            return (
              <Pressable
                key={id}
                testID={`summary-option-${id}`}
                accessibilityRole="button"
                accessibilityState={{ selected: order >= 0, disabled }}
                disabled={disabled}
                onPress={() => toggle(id)}
                style={[styles.option, { backgroundColor: c.surface2, borderColor: order >= 0 ? c.a1 : c.border, opacity: disabled ? 0.5 : 1 }]}
              >
                <View style={[styles.badge, order >= 0 ? { backgroundColor: c.btnBg } : { borderWidth: 1, borderColor: c.borderMed }]}>
                  {order >= 0 ? <Text style={[styles.badgeText, { color: c.onAccent }]}>{order + 1}</Text> : null}
                </View>
                <View style={styles.optionText}>
                  <Text numberOfLines={1} style={[styles.optionLabel, { color: c.text }]}>
                    {SUMMARY_STAT_NAMES[id]}
                  </Text>
                  <Text numberOfLines={1} style={[styles.optionValue, { color: c.textSub }, tabularNums]}>
                    {stats[id].value}
                    {stats[id].unit ? ` ${stats[id].unit}` : ""}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
        <Button testID="summary-done" style={styles.done} fullWidth disabled={picking?.length !== SUMMARY_STATS_COUNT} onPress={done}>
          Gotowe
        </Button>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 20, flexDirection: "row" },
  slot: { flex: 1, minWidth: 0 },
  slotDivided: { borderLeftWidth: 1, paddingLeft: 12, marginLeft: 12 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  value: { fontFamily: fonts.dmSans[700], fontSize: 16, lineHeight: 24 },
  unit: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  options: { flexGrow: 0 },
  optionsContent: { gap: 8 },
  option: { minHeight: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 12 },
  badge: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  badgeText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 16 },
  optionText: { flex: 1, minWidth: 0 },
  optionLabel: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  optionValue: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  done: { marginTop: 16 },
});
