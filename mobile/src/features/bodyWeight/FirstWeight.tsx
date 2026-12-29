import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { parseBodyWeightInput } from "@/domain/bodyWeight";
import { formatNumber } from "@/domain/numberFormat";
import { HoldButton } from "@/features/workouts/StepField";
import { cardShape, fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button, FormField, Invite } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";

const STEP = 0.5;
const kgText = (kg: number) => formatNumber(kg, 1);

/** "Waga" without entries (ADR 141, PWA FirstWeight): the first one is made here, with − and + or typed. */
export function FirstWeight({ onSave }: { onSave: (kg: number) => void }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [text, setText] = useState("75");
  const [error, setError] = useState("");
  const step = (delta: number) => {
    // From the newest text: a hold fires the same function again and again.
    setText((now) => {
      const next = kgText((parseBodyWeightInput(now) ?? 75) + delta);
      return parseBodyWeightInput(next) === null ? now : next;
    });
    setError("");
  };
  const save = () => {
    const kg = parseBodyWeightInput(text);
    if (kg === null) setError("Podaj wagę od 20 do 400 kg (co 0,1 kg)");
    else onSave(kg);
  };
  return (
    <View testID="first-weight" style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
      <Invite title="Ile dziś ważysz?" text="Drugi wpis pokaże już wykres zmian.">
        <FormField error={error || undefined}>
          <View style={[styles.field, { borderColor: c.border }]}>
            <View style={styles.step}>
              <HoldButton label="Zmniejsz wagę o 0,5 kg" text="−" testID="first-weight-minus" onFire={() => step(-STEP)} />
            </View>
            <View style={styles.value}>
              <TextInput
                testID="first-weight-input"
                accessibilityLabel="Waga w kg"
                keyboardType="decimal-pad"
                selectTextOnFocus
                maxLength={5}
                maxFontSizeMultiplier={1.2}
                value={text}
                onChangeText={(v) => {
                  setText(v);
                  setError("");
                }}
                style={[styles.input, display(800, true), tabularNums, { color: c.text }]}
              />
              <Text style={[styles.unit, { color: c.textMuted }]}>kg</Text>
            </View>
            <View style={styles.step}>
              <HoldButton label="Zwiększ wagę o 0,5 kg" text="+" testID="first-weight-plus" onFire={() => step(STEP)} />
            </View>
          </View>
        </FormField>
        <Button size="lg" fullWidth testID="first-weight-save" onPress={save}>
          Zapisz wagę
        </Button>
      </Invite>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 16 },
  field: { flexDirection: "row", alignItems: "center", gap: 8, padding: 8, borderRadius: 16, borderWidth: 1 },
  step: { width: 56, flexDirection: "row" },
  value: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  input: { minWidth: 72, height: 52, padding: 0, textAlign: "right", fontFamily: pwaBarlow[800], fontSize: 36 },
  unit: { fontFamily: fonts.dmSans[500], fontSize: 16, lineHeight: 22, marginTop: 10 },
});
