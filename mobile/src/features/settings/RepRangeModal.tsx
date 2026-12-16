import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { isValidRepRange, MAX_REPS_SETTING, type RepRange } from "@/domain/progression";
import { fonts, useTheme } from "@/theme";
import { Button, FormField, Modal, TextField } from "@/ui";

/** "Zakres powtórzeń" of one exercise (#137; PWA RepRangeModal): the assistant suggests within it. */
export function RepRangeModal({
  initial,
  fallback,
  onSave,
  onClose,
}: {
  initial: RepRange;
  /** Default of the exercise's kind; "Domyślny" goes back to it. */
  fallback: RepRange & { compound: boolean };
  /** null = use the default again. */
  onSave: (range: RepRange | null) => void;
  onClose: () => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [repMin, setRepMin] = useState(String(initial.repMin));
  const [repMax, setRepMax] = useState(String(initial.repMax));
  const [error, setError] = useState("");

  const save = () => {
    const next = { repMin: Number(repMin), repMax: Number(repMax) };
    if (!isValidRepRange(next)) {
      setError(`Podaj zakres od 1 do ${MAX_REPS_SETTING}, dolna granica nie większa niż górna`);
      return;
    }
    onSave(next.repMin === fallback.repMin && next.repMax === fallback.repMax ? null : next);
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      dirty={repMin !== String(initial.repMin) || repMax !== String(initial.repMax)}
      title="Zakres powtórzeń"
      subtitle="W nim asystent podpowiada ciężar i powtórzenia"
    >
      <Text style={[styles.text, { color: c.textSub }]}>
        Domyślnie {fallback.compound ? "ćwiczenie wielostawowe" : "ćwiczenie izolowane"}: {fallback.repMin}–{fallback.repMax} powt.
      </Text>
      <View style={styles.range}>
        <View style={styles.flex}>
          <FormField label="Od (powt.)" error={error || undefined}>
            <TextField testID="rep-range-min" value={repMin} onChangeText={(v) => { setRepMin(v); setError(""); }} keyboardType="number-pad" maxLength={2} />
          </FormField>
        </View>
        <View style={styles.flex}>
          <FormField label="Do (powt.)">
            <TextField testID="rep-range-max" value={repMax} onChangeText={(v) => { setRepMax(v); setError(""); }} keyboardType="number-pad" maxLength={2} />
          </FormField>
        </View>
      </View>
      <View style={styles.buttons}>
        <Button variant="secondary" onPress={() => onSave(null)} testID="rep-range-default" style={styles.flex}>
          Domyślny
        </Button>
        <Button onPress={save} testID="rep-range-save" style={styles.flex}>
          Zapisz
        </Button>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  text: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5, marginBottom: 16 },
  range: { flexDirection: "row", gap: 12 },
  buttons: { flexDirection: "row", gap: 10, marginTop: 16 },
});
