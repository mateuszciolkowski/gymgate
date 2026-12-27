import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { liftedFact, type liftedTotals } from "@/domain/liftedKg";
import type { WeightUnit } from "@/domain/weightUnit";
import { fonts, useTheme } from "@/theme";
import { Icon, LiftedPicture, Modal, ThingPicture } from "@/ui";

/** "Ciekawostka" on Start: every few days one comparison of the lifted kilograms; a tap shows the numbers (ADR 120, PWA LiftedFact). */
export function LiftedFact({ workouts, unit }: { workouts: Parameters<typeof liftedTotals>[0]; unit: WeightUnit }) {
  const c = useTheme().theme.colors;
  const [open, setOpen] = useState(false);
  const fact = useMemo(() => liftedFact(workouts, new Date()), [workouts]);
  if (!fact) return null;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        testID="lifted-fact"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.card, { backgroundColor: c.surface, borderColor: c.border, transform: [{ scale: pressed ? 0.99 : 1 }] }]}
      >
        <ThingPicture thing={fact.thing} width={72} />
        <View style={styles.main}>
          <Text style={[styles.label, { color: c.textMuted }]}>Ciekawostka · {fact.period.toLowerCase()}</Text>
          <Text style={[styles.text, { color: c.text }]}>{fact.text}</Text>
        </View>
        <Icon name="chevronRight" size={14} strokeWidth={2} color={c.textMuted} />
      </Pressable>
      <Modal isOpen={open} onClose={() => setOpen(false)} title="Podniesione kilogramy" subtitle={fact.period} maxWidth="sm">
        <LiftedPicture kg={fact.kg} unit={unit} thing={fact.thing} />
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 56, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 20, flexDirection: "row", alignItems: "center", gap: 14 },
  main: { flex: 1, minWidth: 0 },
  label: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  text: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
});
