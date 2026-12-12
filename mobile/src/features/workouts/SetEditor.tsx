import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { validateSet, ValidationError } from "@/domain/validation";
import { fonts, typeScale, MAX_FONT_SCALE, pwaBarlow, radius, tabularNums, useTheme } from "@/theme";
import { Icon, IconButton } from "@/ui";
import { stepSetValue } from "@/domain/setStep";
import { loadWeightStep } from "@/features/settings/progressionStore";
import { StepButtons } from "./StepButtons";

/** Weight as typed ("62,5" on a Polish keyboard) to a number; empty means 0 (PWA). */
export const parseWeight = (text: string): number =>
  text.trim() === "" ? 0 : Number(text.replace(",", "."));

interface SetEditorProps {
  setNumber: number;
  initialWeight: string;
  initialReps: string;
  testIDPrefix: string;
  onConfirm: (weight: number, reps: number) => void;
  onCancel: () => void;
}

/** Inline editor of one set: used for the new-set draft and for editing a saved set (PWA DraftSetRow / SetRowEditable). */
export function SetEditor({
  setNumber,
  initialWeight,
  initialReps,
  testIDPrefix,
  onConfirm,
  onCancel,
}: SetEditorProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [weight, setWeight] = useState(initialWeight);
  const [reps, setReps] = useState(initialReps);
  const [error, setError] = useState<string | null>(null);

  const confirm = () => {
    const w = parseWeight(weight);
    const r = reps.trim() === "" ? NaN : Number(reps);
    try {
      validateSet(w, r);
    } catch (e) {
      setError(
        e instanceof ValidationError ? e.message : "Wpisz poprawny ciężar (≥0) i powtórzenia (≥1)",
      );
      return;
    }
    onConfirm(w, r);
  };

  const input = [
    styles.input,
    tabularNums,
    { backgroundColor: c.surface, borderColor: c.borderMed, color: c.text },
  ];
  return (
    <View style={[styles.root, { backgroundColor: c.surface2, borderColor: c.a1 }]}>
      <View style={styles.row}>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.number, { color: c.a2 }]}>#{setNumber}</Text>
        <View style={styles.column}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.label, { color: c.textMuted }]}>Ciężar (kg)</Text>
          <TextInput
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            accessibilityLabel="Ciężar (kg)"
            testID={`${testIDPrefix}-weight`}
            value={weight}
            onChangeText={(t) => {
              setWeight(t);
              setError(null);
            }}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={c.textMuted}
            selectionColor={c.a1}
            selectTextOnFocus
            autoFocus
            style={input}
          />
          <StepButtons
            what="ciężar"
            unit=" kg"
            step={loadWeightStep()}
            testID={`${testIDPrefix}-weight-step`}
            onStep={(d) => {
              setWeight((v) => String(stepSetValue(v, d, 0)));
              setError(null);
            }}
          />
        </View>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.times, { color: c.text }]}>×</Text>
        <View style={styles.column}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.label, { color: c.textMuted }]}>Powtórzenia</Text>
          <TextInput
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            accessibilityLabel="Powtórzenia"
            testID={`${testIDPrefix}-reps`}
            value={reps}
            onChangeText={(t) => {
              setReps(t);
              setError(null);
            }}
            keyboardType="number-pad"
            placeholder="1"
            placeholderTextColor={c.textMuted}
            selectionColor={c.a1}
            selectTextOnFocus
            style={input}
          />
          <StepButtons
            what="powtórzenia"
            step={1}
            testID={`${testIDPrefix}-reps-step`}
            onStep={(d) => {
              setReps((v) => String(stepSetValue(v, d, 1)));
              setError(null);
            }}
          />
        </View>
        <View style={styles.actions}>
          <IconButton label="Zapisz serię" variant="primary" size={36} testID={`${testIDPrefix}-confirm`} onPress={confirm}>
            <Icon name="check" size={17} strokeWidth={2.5} color="#ffffff" />
          </IconButton>
          <IconButton label="Anuluj" size={32} testID={`${testIDPrefix}-cancel`} onPress={onCancel}>
            <Icon name="close" size={14} strokeWidth={2} color={c.textMuted} />
          </IconButton>
        </View>
      </View>
      {error ? <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.error, { color: c.error }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { borderRadius: radius.md, borderWidth: 1.5, padding: 10, gap: 6 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  number: {
    width: 24,
    textAlign: "center",
    fontFamily: "Menlo",
    fontWeight: "700",
    fontSize: 13,
    paddingTop: 30,
  },
  column: { flex: 1, minWidth: 0 },
  label: {
    fontFamily: fonts.dmSans[700],
    fontSize: typeScale.label,
    lineHeight: 15,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    textAlign: "center",
    marginBottom: 4,
  },
  input: {
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    textAlign: "center",
    fontFamily: pwaBarlow[800],
    fontSize: 18,
    minHeight: 44,
  },
  times: { fontFamily: fonts.dmSans[700], fontSize: 14, opacity: 0.4, paddingTop: 30 },
  actions: { flexDirection: "row", alignItems: "center", gap: 4, paddingTop: 19 },
  error: { fontFamily: fonts.dmSans[600], fontSize: typeScale.label, lineHeight: 16.5, textAlign: "center" },
});
