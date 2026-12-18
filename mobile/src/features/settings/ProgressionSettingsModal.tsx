import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { progressionSettingDescription, type CountedSets, type ProgressionRange, type ProgressionSettings } from "@/domain/progression";
import { fonts, useTheme } from "@/theme";
import { Button, Modal, Switch, useFormDirty } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";

const COUNTED: Array<{ value: CountedSets; label: string }> = [
  { value: "heaviest", label: "Największy ciężar" },
  { value: "all", label: "Wszystkie serie" },
];
const SET_CHOICES = [2, 3, 4, 5];

type Settings = ProgressionRange & Pick<ProgressionSettings, "defaultSets">;

/** "Ustawienia sugestii" (PWA ProgressionSettingsModal): which sets count, the extra set (ADR 020) and the usual number of sets (#304). */
export function ProgressionSettingsModal({
  initial,
  onSave,
  onClose,
}: {
  initial: Settings;
  onSave: (settings: Settings) => void;
  onClose: () => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [countedSets, setCountedSets] = useState<CountedSets>(initial.countedSets);
  const [extraSets, setExtraSets] = useState(initial.extraSets);
  const [defaultSets, setDefaultSets] = useState(initial.defaultSets);
  const { isDirty } = useFormDirty(
    { countedSets: initial.countedSets, extraSets: initial.extraSets, defaultSets: initial.defaultSets },
    { countedSets, extraSets, defaultSets },
  );
  // A stored count outside the chips (set elsewhere) still shows as selected.
  const setChoices = SET_CHOICES.includes(initial.defaultSets) ? SET_CHOICES : [...SET_CHOICES, initial.defaultSets].sort((a, b) => a - b);

  const describe = (key: Parameters<typeof progressionSettingDescription>[0]) =>
    progressionSettingDescription(key, { enabled: true, useBodyWeight: true, countedSets, defaultSets, extraSets });

  // The range is per exercise now (#137); the stored device-wide one is kept as it was.
  const save = () => onSave({ repMin: initial.repMin, repMax: initial.repMax, countedSets, extraSets, defaultSets });

  return (
    <Modal
      isOpen
      onClose={onClose}
      dirty={isDirty}
      title="Ustawienia sugestii" subtitle="Kiedy dołożyć, a kiedy trzymać poziom">
      <Text style={[styles.text, { color: c.textSub }]}>
        Podpowiedź pojawia się tylko wtedy, gdy warto dołożyć. Ciężar: gdy dwa razy z rzędu dojdziesz do górnej granicy we wszystkich liczonych seriach albo raz ją przekroczysz. Serię lub powtórzenie: gdy wynik stoi w miejscu. Po co najmniej 10 dniach bez treningu nic nie dokładaj. Poza tym trzymaj ten sam poziom.
      </Text>
      <Text style={[styles.text, { color: c.textSub }]}>
        Zakres powtórzeń ma każde ćwiczenie osobno: wolny ciężar i maszyny na talerze 6–8, maszyny na stosie i wyciąg 8–12, masa ciała: wielostawowe 6–8, pozostałe 8–12. Zmienisz go w szczegółach ćwiczenia.
      </Text>
      <Text style={[styles.label, { color: c.textMuted }]}>Domyślna liczba serii</Text>
      <View style={[styles.switch, { backgroundColor: c.surface2 }]}>
        {setChoices.map((n) => (
          <Pressable hitSlop={HIT_SLOP_Y}
            key={n}
            accessibilityRole="button"
            accessibilityState={{ selected: defaultSets === n }}
            testID={`progression-sets-${n}`}
            onPress={() => setDefaultSets(n)}
            style={[styles.switchBtn, defaultSets === n && { backgroundColor: c.a1 }]}
          >
            <Text style={[styles.switchText, { color: defaultSets === n ? c.onAccent : c.textMuted }]}>{n}</Text>
          </Pressable>
        ))}
      </View>
      <Text testID="progression-desc-defaultSets" style={[styles.hint, styles.section, { color: c.textMuted }]}>{describe("defaultSets")} Możesz to zmienić przy każdym ćwiczeniu.</Text>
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
      <Text testID="progression-desc-countedSets" style={[styles.hint, { color: c.textMuted }]}>{describe("countedSets")}</Text>
      <View style={styles.extra}>
        <Switch
          testID="progression-extra-sets"
          checked={extraSets}
          onChange={setExtraSets}
          label="Proponuj dodatkową serię"
          description={describe("extraSets")}
        />
      </View>
      <View style={styles.buttons}>
        <Button variant="secondary" onPress={onClose} testID="progression-cancel" style={styles.flex}>
          Anuluj
        </Button>
        <Button onPress={save} disabled={!isDirty} testID="progression-save" style={styles.flex}>
          Zapisz
        </Button>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  text: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5, marginBottom: 16 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, marginBottom: 6 },
  switch: { flexDirection: "row", padding: 2, borderRadius: 8 },
  switchBtn: { flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: 8 },
  switchText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  hint: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 6 },
  extra: { marginTop: 16 },
  section: { marginBottom: 16 },
  buttons: { flexDirection: "row", gap: 10, marginTop: 16 },
});
