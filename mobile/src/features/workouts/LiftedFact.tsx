import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { bigWeight, type liftedFact } from "@/domain/liftedKg";
import type { WeightUnit } from "@/domain/weightUnit";
import { cardShape, fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { LiftedPicture, Modal, ThingPicture } from "@/ui";

/** The lifted kilograms next to some thing, as the card of the day every few days; a tap shows the picture large (ADR 120, 172, PWA LiftedFact). */
export function LiftedFact({ fact, unit }: { fact: NonNullable<ReturnType<typeof liftedFact>>; unit: WeightUnit }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        testID="lifted-fact"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border, transform: [{ scale: pressed ? 0.99 : 1 }] }]}
      >
        <View style={styles.main}>
          <Text style={[styles.label, { color: c.textSub }]}>{fact.period}</Text>
          <Text style={[styles.value, display(800, true), tabularNums, { color: c.a2 }]}>{bigWeight(fact.kg, unit)}</Text>
          <Text style={[styles.note, { color: c.textMuted }]}>{fact.text}</Text>
        </View>
        <ThingPicture thing={fact.thing} width={84} />
      </Pressable>
      <Modal isOpen={open} onClose={() => setOpen(false)} title="Podniesione kilogramy" subtitle={fact.period} maxWidth="sm">
        <LiftedPicture kg={fact.kg} unit={unit} thing={fact.thing} />
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 16, borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 20 },
  main: { flex: 1, minWidth: 0 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  value: { fontFamily: pwaBarlow[800], fontSize: 28, lineHeight: 35 },
  note: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 20 },
});
