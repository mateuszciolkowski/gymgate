import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { cardStats, pickedStatsCount, SUMMARY_STAT_IDS, SUMMARY_STAT_NAMES, type SummaryStat, type SummaryStatId } from "@/domain/summaryStats";
import { loadSummaryStats, saveSummaryStats } from "@/features/settings/progressionStore";
import { cardShape, fonts, tabularNums, useTheme } from "@/theme";
import { Button, Icon, Modal } from "@/ui";

const PICKABLE = SUMMARY_STAT_IDS.filter((id) => id !== "bodyWeight");

/**
 * Summary card on top of Treningi: 3 tiles; a tap opens the picker. With weight tracking (`onAddWeight` given, ADR 053)
 * the third tile is always "Waga" and opens the body weight entry, so the user picks two (PWA SummaryStatsCard).
 */
export function SummaryStatsCard({ stats, onAddWeight }: { stats: Record<SummaryStatId, SummaryStat>; onAddWeight?: () => void }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const tracking = onAddWeight !== undefined;
  const [stored, setStored] = useState(loadSummaryStats);
  const chosen = cardStats(stored, tracking);
  const count = pickedStatsCount(tracking);
  const [picking, setPicking] = useState<SummaryStatId[] | null>(null);

  const toggle = (id: SummaryStatId) =>
    setPicking((p) => (!p ? p : p.includes(id) ? p.filter((x) => x !== id) : p.length < count ? [...p, id] : p));
  const done = () => {
    if (picking?.length !== count) return;
    const next = tracking ? [...picking, "bodyWeight" as const] : picking;
    saveSummaryStats(next);
    setStored(next);
    setPicking(null);
  };
  const full = (picking?.length ?? 0) >= count;

  return (
    <>
      <View testID="summary-stats" style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
        {chosen.map((id, i) => {
          const weight = id === "bodyWeight" ? onAddWeight : undefined;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={weight ? "Dodaj dzisiejszą wagę" : "Zmień statystyki"}
              testID={`summary-stat-${id}`}
              onPress={weight ?? (() => setPicking(chosen.filter((x) => x !== "bodyWeight")))}
              style={({ pressed }) => [styles.slot, i > 0 && [styles.slotDivided, { borderLeftColor: c.border }], { opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={styles.labelRow}>
                <Text numberOfLines={1} style={[styles.label, styles.labelText, { color: c.textMuted }]}>
                  {stats[id].label}
                </Text>
                {weight ? (
                  <View testID="weight-add-badge" style={[styles.add, { backgroundColor: c.a1 }]}>
                    <Icon name="plus" size={12} strokeWidth={3} color={c.onAccent} />
                  </View>
                ) : null}
              </View>
              <Text numberOfLines={1} style={[styles.value, tabularNums, { color: c.text }]}>
                {stats[id].value}
              </Text>
              <Text numberOfLines={1} style={[styles.unit, { color: c.textMuted }]}>
                {stats[id].unit || " "}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Modal isOpen={picking !== null} onClose={() => setPicking(null)} title="Wybierz statystyki" subtitle={tracking ? "Zaznacz 2, w kolejności na karcie. Trzecia jest zawsze waga." : "Zaznacz 3, w kolejności na karcie"}>
        <ScrollView style={styles.options} contentContainerStyle={styles.optionsContent}>
          {PICKABLE.map((id) => {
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
        <Button testID="summary-done" style={styles.done} fullWidth disabled={picking?.length !== count} onPress={done}>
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
  labelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4 },
  labelText: { flexShrink: 1 },
  add: { width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },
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
