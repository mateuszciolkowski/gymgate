import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { parseBodyWeights, weightOn, type BodyWeight } from "@/domain/bodyWeight";
import { formatNumber } from "@/domain/numberFormat";
import { localDayString } from "@/domain/workoutDates";
import { getProfile } from "@/db/repositories";
import { useDbQuery } from "@/providers";
import { cardShape, fonts, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { HIT_SLOP } from "@/ui/touch";
import { BodyWeightDialog } from "./BodyWeightDialog";

export const daysAgoText = (days: number): string => (days === 0 ? "dziś" : days === 1 ? "wczoraj" : `${days} dni temu`);
export const kgText = (kg: number): string => `${formatNumber(kg, 1)} kg`;

/** Lines of the card for a day: today's entry, or the button with the last entry under it. */
export function cardText(log: BodyWeight[], today: string): { primary: string; secondary: string | null } {
  const entry = log.find((e) => e.date === today);
  if (entry) return { primary: `Dziś: ${kgText(entry.kg)}`, secondary: "Zmień" };
  const last = weightOn(log, today);
  return { primary: "Dodaj dzisiejszą wagę", secondary: last ? `Ostatnio: ${kgText(last.kg)} · ${daysAgoText(last.gapDays)}` : null };
}

/** The log of the signed-in account (ADR 038). */
export const useBodyWeights = (): BodyWeight[] => parseBodyWeights(useDbQuery(getProfile)?.bodyWeights);

/** Body weight row on Treningi (#304): adds or changes today's weight; "Historia" opens the Waga screen. */
export function BodyWeightCard() {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const log = useBodyWeights();
  const [open, setOpen] = useState(false);
  const today = localDayString(new Date());
  const { primary, secondary } = cardText(log, today);
  const prefill = log.find((e) => e.date === today)?.kg ?? log.at(-1)?.kg ?? null;

  return (
    <>
      <View style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
        <Pressable
          accessibilityRole="button"
          testID="body-weight-card"
          onPress={() => setOpen(true)}
          style={({ pressed }) => [styles.main, { opacity: pressed ? 0.7 : 1 }]}
        >
          <View style={[styles.icon, { backgroundColor: c.surface2 }]}>
            <Icon name="scale" color={c.a1} />
          </View>
          <View style={styles.text}>
            <Text numberOfLines={1} style={[styles.primary, { color: c.text }]}>
              {primary}
            </Text>
            {secondary ? (
              <Text numberOfLines={1} style={[styles.secondary, { color: c.textMuted }]}>
                {secondary}
              </Text>
            ) : null}
          </View>
        </Pressable>
        <Pressable hitSlop={HIT_SLOP} accessibilityRole="button" testID="body-weight-history" onPress={() => router.push("/weight")} style={[styles.history, { backgroundColor: c.surface2 }]}>
          <Text style={[styles.historyLabel, { color: c.textSub }]}>Historia</Text>
        </Pressable>
      </View>
      {open ? <BodyWeightDialog date={today} initialKg={prefill} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 20, flexDirection: "row", alignItems: "center", gap: 10 },
  main: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 12 },
  icon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, minWidth: 0 },
  primary: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  secondary: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  history: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  historyLabel: { fontFamily: fonts.dmSans[600], fontSize: 12, lineHeight: 18 },
});
