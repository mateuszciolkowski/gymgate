import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { isValidProgressionSettings, MAX_REPS_SETTING, type CountedSets, type ProgressionRange } from "@/domain/progression";
import { fonts, useTheme } from "@/theme";
import { Button, FormField, Modal, Switch, TextField } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";

const COUNTED: Array<{ value: CountedSets; label: string }> = [
  { value: "heaviest", label: "Największy ciężar" },
  { value: "all", label: "Wszystkie serie" },
];

/** "Ustawienia sugestii" (PWA ProgressionSettingsModal): rep range and which sets count (ADR 020). */
export function ProgressionSettingsModal({
  initial,
  onSave,
  onClose,
}: {
  initial: ProgressionRange;
  onSave: (settings: ProgressionRange) => void;
  onClose: () => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [repMin, setRepMin] = useState(String(initial.repMin));
  const [repMax, setRepMax] = useState(String(initial.repMax));
  const [countedSets, setCountedSets] = useState<CountedSets>(initial.countedSets);
  const [extraSets, setExtraSets] = useState(initial.extraSets);
  const [error, setError] = useState("");

  const save = () => {
    const next = { repMin: Number(repMin), repMax: Number(repMax), countedSets, extraSets };
    if (!isValidProgressionSettings(next)) {
      setError(`Podaj zakres od 1 do ${MAX_REPS_SETTING}, dolna granica nie większa niż górna`);
      return;
    }
    onSave(next);
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      dirty={repMin !== String(initial.repMin) || repMax !== String(initial.repMax) || countedSets !== initial.countedSets || extraSets !== initial.extraSets}
      title="Ustawienia sugestii" subtitle="Kiedy dołożyć, a kiedy trzymać poziom">
      <Text style={[styles.text, { color: c.textSub }]}>
        Podpowiedź pojawia się tylko wtedy, gdy warto dołożyć. Ciężar: gdy dwa razy z rzędu dojdziesz do górnej granicy we wszystkich liczonych seriach albo raz ją przekroczysz. Serię lub powtórzenie: gdy wynik stoi w miejscu. Po co najmniej 10 dniach bez treningu nic nie dokładaj. Poza tym trzymaj ten sam poziom.
      </Text>
      <View style={styles.range}>
        <View style={styles.flex}>
          <FormField label="Od (powt.)">
            <TextField testID="progression-min" value={repMin} onChangeText={setRepMin} keyboardType="number-pad" maxLength={2} />
          </FormField>
        </View>
        <View style={styles.flex}>
          <FormField label="Do (powt.)">
            <TextField testID="progression-max" value={repMax} onChangeText={setRepMax} keyboardType="number-pad" maxLength={2} />
          </FormField>
        </View>
      </View>
      <Text style={[styles.label, { color: c.textMuted }]}>Liczone serie</Text>
      <View style={[styles.switch, { backgroundColor: c.surface2 }]}>
        {COUNTED.map((o) => (
          <Pressable hitSlop={HIT_SLOP_Y}
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: countedSets === o.value }}
            testID={`progression-counted-${o.value}`}
            onPress={() => setCountedSets(o.value)}
            style={[styles.switchBtn, countedSets === o.value && { backgroundColor: c.a1 }]}
          >
            <Text style={[styles.switchText, { color: countedSets === o.value ? c.onAccent : c.textMuted }]}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={[styles.hint, { color: c.textMuted }]}>„Największy ciężar” pomija lżejsze serie, np. rozgrzewkę.</Text>
      <View style={styles.extra}>
        <Switch
          testID="progression-extra-sets"
          checked={extraSets}
          onChange={setExtraSets}
          label="Proponuj dodatkową serię"
          description="Gdy wynik stoi w miejscu. Wyłączone: tylko ciężar i powtórzenia."
        />
      </View>
      {error ? (
        <Text accessibilityRole="alert" testID="progression-error" style={[styles.error, { color: c.error }]}>
          {error}
        </Text>
      ) : null}
      <View style={styles.buttons}>
        <Button variant="secondary" onPress={onClose} testID="progression-cancel" style={styles.flex}>
          Anuluj
        </Button>
        <Button onPress={save} testID="progression-save" style={styles.flex}>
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
  label: { fontFamily: fonts.dmSans[700], fontSize: 11, lineHeight: 16.5, marginBottom: 6 },
  switch: { flexDirection: "row", padding: 2, borderRadius: 8 },
  switchBtn: { flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: 8 },
  switchText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  hint: { fontFamily: fonts.dmSans[400], fontSize: 11, lineHeight: 16.5, marginTop: 6 },
  extra: { marginTop: 16 },
  error: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 19.5, marginTop: 12 },
  buttons: { flexDirection: "row", gap: 10, marginTop: 16 },
});
