import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { formatNumber } from "@/domain/numberFormat";
import { validateSet, ValidationError } from "@/domain/validation";
import { fonts, typeScale, MAX_FONT_SCALE, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button } from "@/ui";
import { isTypedSetValue, pressPadKey, stepSetValue } from "@/domain/setStep";
import { loadWeightStep } from "@/features/settings/progressionStore";
import { useNumPad } from "./NumPad";
import { StepField } from "./StepField";

type Field = "weight" | "reps";

/** Weight as typed ("62,5" on a Polish keyboard) to a number; empty means 0 (PWA). */
export const parseWeight = (text: string): number =>
  text.trim() === "" ? 0 : Number(text.replace(",", "."));

interface SetEditorProps {
  setNumber: number;
  initialWeight: string;
  initialReps: string;
  testIDPrefix: string;
  /** Bodyweight exercise (ADR 039): the weight is the added load. */
  bodyweight?: boolean;
  /** Last time's values, for a new set with an empty weight: shown in grey, and the −/+ buttons count from the weight (ADR 076). */
  hint?: { weight: string; reps: string } | null;
  /** A saved set: "Usuń serię" under the buttons. */
  onDelete?: () => void;
  onConfirm: (weight: number, reps: number) => void;
  onCancel: () => void;
}

/** Inline editor of one set: used for the new-set draft and for editing a saved set (PWA SetEditor). */
export function SetEditor({
  setNumber,
  initialWeight,
  initialReps,
  testIDPrefix,
  bodyweight = false,
  hint = null,
  onDelete,
  onConfirm,
  onCancel,
}: SetEditorProps) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [weight, setWeight] = useState(initialWeight);
  const [reps, setReps] = useState(initialReps);
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState<Field | null>(null);
  // The value is selected on entry, so the first key replaces it.
  const [selected, setSelected] = useState(true);
  const root = useRef<ComponentRef<typeof View>>(null);
  const { show } = useNumPad();
  const hintWeight = hint && Number(hint.weight) > 0 ? hint.weight : null;

  // State keeps a dot (as the API does), the field shows a comma.
  const change = (field: Field, text: string) => {
    const shown = text.replace(".", ",");
    if (!isTypedSetValue(shown, field === "weight")) return;
    (field === "weight" ? setWeight : setReps)(shown.replace(",", "."));
    setSelected(false);
    setError(null);
  };

  const press = (key: string) => {
    if (!focused) return;
    const text = (focused === "weight" ? weight : reps).replace(".", ",");
    const next = pressPadKey(text, key, selected ? 0 : text.length, text.length, focused === "weight");
    if (next) change(focused, next.text);
  };
  const latestPress = useRef(press);
  useEffect(() => {
    latestPress.current = press;
  });

  // Our digits instead of the system keyboard (#262).
  useEffect(() => {
    if (!focused) return;
    show({ decimal: focused === "weight", onKey: (key) => latestPress.current(key), editor: root });
    return () => show(null);
  }, [focused, show]);

  const fieldProps = (field: Field, length: number) => ({
    showSoftInputOnFocus: false,
    // The pad types over the whole value or at its end, so the field shows exactly that.
    ...(focused === field && { selection: { start: selected ? 0 : length, end: length } }),
    onFocus: () => {
      setFocused(field);
      setSelected(true);
    },
    onBlur: () => setFocused((f) => (f === field ? null : f)),
    onChangeText: (text: string) => change(field, text),
  });

  const confirm = () => {
    // The grey weight is only a hint: it is never saved unless the user picks it.
    if (hintWeight && weight.trim() === "") {
      setError(`Wpisz ciężar. Szare ${formatNumber(hintWeight)} kg to wynik z ostatniego razu.`);
      return;
    }
    const w = parseWeight(weight);
    const r = reps.trim() === "" ? NaN : Number(reps);
    try {
      validateSet(w, r);
    } catch (e) {
      setError(
        e instanceof ValidationError ? e.message : "Wpisz ciężar od 0 do 9999,99 kg i co najmniej 1 powtórzenie",
      );
      return;
    }
    onConfirm(w, r);
  };

  const weightLabel = bodyweight ? "+ obciążenie (kg)" : "Ciężar (kg)";
  const input = [
    styles.input,
    display(800),
    tabularNums,
    { color: c.text },
  ];
  return (
    <View ref={root} collapsable={false} style={styles.root}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.title, { color: c.a2 }]}>Seria {setNumber}</Text>
      {/* Side by side; one under the other where a value would not fit between the buttons. */}
      <View style={styles.row}>
        <View style={styles.column}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.label, { color: c.textSub }]}>{weightLabel}</Text>
          <StepField
            what="ciężar"
            unit=" kg"
            step={loadWeightStep()}
            testID={`${testIDPrefix}-weight-step`}
            focused={focused === "weight"}
            onStep={(d) => {
              setWeight((v) => String(stepSetValue(v, d, 0, hintWeight ?? "")));
              setError(null);
            }}
          >
            <TextInput
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              accessibilityLabel={weightLabel}
              testID={`${testIDPrefix}-weight`}
              {...fieldProps("weight", weight.length)}
              value={weight.replace(".", ",")}
              keyboardType="decimal-pad"
              placeholder={hintWeight ? formatNumber(hintWeight) : "0"}
              autoFocus
              placeholderTextColor={c.textMuted}
              selectionColor={c.a1}
              style={input}
            />
          </StepField>
        </View>
        <View style={styles.column}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.label, { color: c.textSub }]}>Powtórzenia</Text>
          <StepField
            what="powtórzenia"
            step={1}
            testID={`${testIDPrefix}-reps-step`}
            focused={focused === "reps"}
            onStep={(d) => {
              setReps((v) => String(stepSetValue(v, d, 1)));
              setError(null);
            }}
          >
            <TextInput
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              accessibilityLabel="Powtórzenia"
              testID={`${testIDPrefix}-reps`}
              value={reps}
              {...fieldProps("reps", reps.length)}
              keyboardType="number-pad"
              placeholder="1"
              placeholderTextColor={c.textMuted}
              selectionColor={c.a1}
              style={input}
            />
          </StepField>
        </View>
      </View>
      {hintWeight ? (
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} testID={`${testIDPrefix}-hint`} style={[styles.hint, { color: c.textMuted }]}>
          Ostatnio: {formatNumber(hintWeight)} kg × {hint!.reps}. Przyciski −/+ liczą od tego ciężaru.
        </Text>
      ) : null}
      {/* Full-width save in thumb reach, at least 48 px (#206). */}
      <View style={styles.actions}>
        <Button variant="secondary" size="lg" accessibilityLabel="Anuluj" testID={`${testIDPrefix}-cancel`} onPress={onCancel}>
          Anuluj
        </Button>
        <View style={styles.save}>
          <Button size="lg" fullWidth testID={`${testIDPrefix}-confirm`} onPress={confirm}>
            Zapisz serię
          </Button>
        </View>
      </View>
      {onDelete ? (
        <Pressable accessibilityRole="button" testID={`${testIDPrefix}-delete`} onPress={onDelete} style={styles.delete}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.deleteText, { color: c.error }]}>Usuń serię</Text>
        </Pressable>
      ) : null}
      {error ? <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.error, { color: c.error }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingVertical: 8, gap: 8 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  column: { flex: 1, minWidth: 140 },
  label: { fontFamily: fonts.dmSans[600], fontSize: typeScale.label, lineHeight: 16.5, marginBottom: 4 },
  input: { flex: 1, minWidth: 0, paddingHorizontal: 2, paddingVertical: 0, textAlign: "center", fontFamily: pwaBarlow[800], fontSize: 18 },
  actions: { flexDirection: "row", gap: 8 },
  save: { flex: 1 },
  hint: { fontFamily: fonts.dmSans[400], fontSize: typeScale.label, lineHeight: 16.5 },
  delete: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  deleteText: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  error: { fontFamily: fonts.dmSans[600], fontSize: typeScale.label, lineHeight: 16.5, textAlign: "center" },
});
