import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { cardStats, pickedStatsCount, SUMMARY_STAT_IDS, SUMMARY_STAT_NAMES, type SummaryStat, type SummaryStatId } from "@/domain/summaryStats";
import { loadSummaryStats, saveSummaryStats } from "@/features/settings/progressionStore";
import { cardShape, fonts, tabularNums, useTheme } from "@/theme";
import { Button, Icon, Modal } from "@/ui";

interface Props {
  stats: Record<SummaryStatId, SummaryStat>;
  /** "Zapisywanie wagi" (ADR 053): "Waga" is the fixed third tile. */
  tracking: boolean;
  /** No weight logged for today: with tracking the "Waga" tile is highlighted (ADR 061). */
  weightDue: boolean;
  onAddWeight: () => void;
}

/**
 * Card of "Twoje osiągnięcia" in Statystyki (ADR 112): 3 tiles; a tap opens the picker, a tap on "Waga" the body weight entry. With weight tracking
 * (ADR 053) "Waga" is always the third tile, so the user picks two; without it "Waga" is an optional pick (ADR 061).
 * Same as the PWA SummaryStatsCard.
 */
export function SummaryStatsCard({ stats, tracking, weightDue, onAddWeight }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const pickable = tracking ? SUMMARY_STAT_IDS.filter((id) => id !== "bodyWeight") : SUMMARY_STAT_IDS;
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
          const weight = id === "bodyWeight";
          const due = weight && tracking && weightDue;
          const muted = due ? c.a1 : c.textMuted;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={`${stats[id].label}: ${stats[id].value} ${stats[id].unit}`.trim() + (weight ? ". Dodaj dzisiejszą wagę" : ". Zmień statystyki")}
              accessibilityHint={due ? "Brak wagi z dzisiaj" : undefined}
              testID={`summary-stat-${id}`}
              onPress={weight ? onAddWeight : () => setPicking(tracking ? chosen.filter((x) => x !== "bodyWeight") : chosen)}
              style={({ pressed }) => [
                styles.slot,
                i > 0 && [styles.slotDivided, !due && { borderLeftColor: c.border }],
                due && [styles.due, { backgroundColor: `${c.a1}29`, borderColor: c.a1 }],
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              {weight ? (
                <View testID="weight-add-badge" style={[styles.add, due ? styles.addDue : null, { backgroundColor: c.a1 }]}>
                  <Icon name="plus" size={12} strokeWidth={3} color={c.onAccent} />
                </View>
              ) : null}
              <Text numberOfLines={1} style={[styles.label, weight && styles.labelBeside, { color: muted }]}>
                {stats[id].label}
              </Text>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.value, tabularNums, { color: c.text }]}>
                {stats[id].value}
              </Text>
              <Text numberOfLines={1} style={[styles.unit, due && styles.unitDue, { color: muted }]}>
                {stats[id].unit || " "}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Modal isOpen={picking !== null} onClose={() => setPicking(null)} title="Wybierz statystyki" subtitle={tracking ? "Zaznacz 2, w kolejności na karcie. Trzecia jest zawsze waga." : "Zaznacz 3, w kolejności na karcie"}>
        <ScrollView style={styles.options} contentContainerStyle={styles.optionsContent}>
          {pickable.map((id) => {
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
  due: { borderWidth: 1.5, borderRadius: 12, marginVertical: -6, paddingVertical: 6, paddingHorizontal: 10 },
  unitDue: { fontFamily: fonts.dmSans[700] },
  add: { position: "absolute", top: 0, right: 0, width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  addDue: { top: 4, right: 4 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, textAlign: "center" },
  labelBeside: { paddingHorizontal: 20 },
  value: { fontFamily: fonts.dmSans[700], fontSize: 16, lineHeight: 24, textAlign: "center" },
  unit: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, textAlign: "center" },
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
