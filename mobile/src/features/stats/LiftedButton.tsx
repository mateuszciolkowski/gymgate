import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { bigWeight, liftedTotals } from "@/domain/liftedKg";
import type { WeightUnit } from "@/domain/weightUnit";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Icon, LiftedPicture, Modal } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";

/** Quiet row under the numbers of "Statystyki"; opens the comparison for this month and for everything (#598, ADR 119, PWA LiftedButton). */
export function LiftedButton({ workouts, unit }: { workouts: Parameters<typeof liftedTotals>[0]; unit: WeightUnit }) {
  const c = useTheme().theme.colors;
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(false);
  const totals = useMemo(() => liftedTotals(workouts, new Date()), [workouts]);
  if (totals.all <= 0) return null;
  const kg = month ? totals.month : totals.all;
  return (
    <>
      <Pressable accessibilityRole="button" testID="open-lifted" hitSlop={HIT_SLOP_Y} onPress={() => setOpen(true)} style={styles.row}>
        <Text style={[styles.title, { color: c.textSub }]}>Podniesione kilogramy</Text>
        <Text style={[styles.value, tabularNums, { color: c.textMuted }]}>{bigWeight(totals.all, unit)}</Text>
        <Icon name="chevronRight" size={14} strokeWidth={2} color={c.textMuted} />
      </Pressable>
      <Modal isOpen={open} onClose={() => setOpen(false)} title="Podniesione kilogramy" subtitle="Ciężar × powtórzenia, razem" maxWidth="sm">
        {totals.month > 0 ? (
          <View style={[styles.tabs, { backgroundColor: c.surface2, borderColor: c.border }]}>
            {[false, true].map((m) => (
              <Pressable
                key={String(m)}
                testID={m ? "lifted-month" : "lifted-all"}
                accessibilityRole="button"
                accessibilityState={{ selected: month === m }}
                onPress={() => setMonth(m)}
                style={[styles.tab, month === m && { backgroundColor: c.surface }]}
              >
                <Text style={[styles.tabText, { color: month === m ? c.text : c.textMuted }]}>{m ? "Ten miesiąc" : "Od początku"}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <LiftedPicture kg={kg} unit={unit} />
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 36, marginTop: -12, marginBottom: 20, paddingHorizontal: 4, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  value: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 19 },
  title: { flex: 1, fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 19 },
  tabs: { flexDirection: "row", padding: 2, borderRadius: 14, borderWidth: 1, marginBottom: 24 },
  tab: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  tabText: { fontFamily: fonts.dmSans[700], fontSize: 13 },
});
