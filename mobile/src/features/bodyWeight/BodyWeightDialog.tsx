import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { parseBodyWeightInput } from "@/domain/bodyWeight";
import { formatNumber } from "@/domain/numberFormat";
import { setBodyWeight } from "@/db/repositories";
import { useAction } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Button, FormField, Modal, TextField, useFormDirty } from "@/ui";

/** "Waga ciała": sets the body weight of one day (#304, ADR 038); saved locally and sent by sync. */
export function BodyWeightDialog({ date, initialKg, onClose, onSaving }: { date: string; initialKg: number | null; onClose: () => void; /** Just before the write. */ onSaving?: () => void }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const act = useAction();
  const initial = initialKg === null ? "" : formatNumber(initialKg, 1);
  const [text, setText] = useState(initial);
  const [error, setError] = useState("");
  const { isDirty } = useFormDirty({ text: initial }, { text });

  const save = () => {
    const kg = parseBodyWeightInput(text);
    if (kg === null) {
      setError("Podaj wagę od 20 do 400 kg (co 0,1 kg)");
      return;
    }
    onSaving?.();
    act((ctx) => setBodyWeight(ctx, date, kg));
    onClose();
  };

  return (
    <Modal isOpen onClose={onClose} dirty={isDirty} onSave={save} title="Waga ciała">
      <FormField error={error || undefined}>
        <View style={styles.row}>
          <TextField
            testID="body-weight-input"
            accessibilityLabel="Waga ciała w kg"
            value={text}
            onChangeText={(v) => {
              setText(v);
              setError("");
            }}
            keyboardType="decimal-pad"
            maxLength={5}
            autoFocus
            invalid={!!error}
            style={styles.flex}
          />
          <Text style={[styles.unit, { color: c.textSub }]}>kg</Text>
        </View>
      </FormField>
      <View style={styles.buttons}>
        <Button variant="secondary" onPress={onClose} testID="body-weight-cancel" style={styles.flex}>
          Anuluj
        </Button>
        <Button onPress={save} testID="body-weight-save" style={styles.flex}>
          Zapisz
        </Button>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  unit: { fontFamily: fonts.dmSans[700], fontSize: 15 },
  buttons: { flexDirection: "row", gap: 10, marginTop: 16 },
});
