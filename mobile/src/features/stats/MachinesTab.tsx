import { StyleSheet, Text, View } from "react-native";
import type { RatioStatus } from "@/domain/machineRatio";
import { formatNumber } from "@/domain/numberFormat";
import type { exerciseMachines } from "@/features/workouts/machineContext";
import { cardShape, fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";

const BADGE: Record<RatioStatus, string> = {
  reference: "Twoja zwykła",
  sure: "Przełożenie znane",
  rough: "Przełożenie wstępne",
  unknown: "Przełożenie jeszcze nieznane",
  usual: "Jak zwykle",
};

/** Exercise tab "Maszyny" (#304): one card per machine the exercise was done on (PWA MachinesTab). */
export function MachinesTab({ machines, summaries }: { machines: NonNullable<ReturnType<typeof exerciseMachines>>; summaries: Map<string, string> }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const ref = machines.referenceLabel;
  return (
    <View style={styles.list}>
      {machines.cards.map((m) => (
        <View key={m.key} testID={`machine-card-${m.key}`} style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
          <Text style={[styles.title, display(700, true), { color: c.text }]}>{m.label}</Text>
          <Text
            testID={`machine-badge-${m.key}`}
            style={[styles.badge, m.status === "reference" ? { color: c.onAccent, backgroundColor: c.a1, borderColor: c.a1 } : { color: c.textSub, borderColor: c.border }]}
          >
            {BADGE[m.status]}
          </Text>
          {m.status !== "reference" && m.status !== "usual" && m.factor !== null ? (
            <Text style={[styles.line, { color: c.text }, tabularNums]}>
              ≈ {m.factor.toFixed(1).replace(".", ",")}× względem {ref}
            </Text>
          ) : null}
          <Text style={[styles.line, { color: c.textSub }, tabularNums]}>Treningi: {m.sessions}</Text>
          <Text style={[styles.line, { color: c.textSub }, tabularNums]}>Ostatnio: {summaries.get(m.lastWorkoutId) ?? "—"}</Text>
          <Text style={[styles.line, { color: c.textSub }, tabularNums]}>Najlepszy szacowany 1RM: {formatNumber(m.best)} kg</Text>
          {m.equivalence ? (
            <Text style={[styles.line, styles.strong, { color: c.a2 }, tabularNums]}>
              {formatNumber(m.equivalence.reference)} kg na {ref} ≈ {formatNumber(m.equivalence.here)} kg tutaj
            </Text>
          ) : null}
        </View>
      ))}
      <Text style={[styles.footer, { color: c.textMuted }]}>
        Apka uczy się przełożenia z Twoich treningów: porównuje wyniki z tego samego okresu i bierze środkową wartość, więc jeden słabszy dzień nic nie psuje.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10, marginBottom: 24 },
  card: { padding: 14, gap: 4 },
  title: { fontFamily: pwaBarlow[700], fontSize: 17, lineHeight: 22 },
  badge: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: 999,
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 1,
    fontFamily: fonts.dmSans[700],
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 2,
  },
  line: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 19 },
  strong: { fontFamily: fonts.dmSans[700] },
  footer: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, textAlign: "center", paddingHorizontal: 8 },
});
