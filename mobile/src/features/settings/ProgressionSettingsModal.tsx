import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { COMMON_RANGES, progressionSettingDescription, rangeLabel, type CountedSets, type SettingDescription, type ProgressionRange, type ProgressionSettings } from "@/domain/progression";
import { fonts, useTheme } from "@/theme";
import { Button, Modal, Switch, useFormDirty } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";

const COUNTED: Array<{ value: CountedSets; label: string }> = [
  { value: "heaviest", label: "Największy ciężar" },
  { value: "all", label: "Wszystkie serie" },
];
const SET_CHOICES = [2, 3, 4, 5];

type Settings = ProgressionRange & Pick<ProgressionSettings, "defaultSets" | "commonRange">;

/** "Ustawienia sugestii" (PWA ProgressionSettingsModal): which sets count, the extra set (ADR 020) and the usual number of sets (#304). */
/** Summary in normal secondary text, the example (and an optional note) below it, smaller and muted. */
function Describe({ d, note }: { d: SettingDescription; note?: string }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <>
      <Text style={[styles.summary, { color: c.textSub }]}>{d.summary}</Text>
      {d.example ? <Text style={[styles.example, { color: c.textMuted }]}>{d.example}</Text> : null}
      {note ? <Text style={[styles.example, { color: c.textMuted }]}>{note}</Text> : null}
    </>
  );
}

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
  const [commonRange, setCommonRange] = useState(initial.commonRange);
  const { isDirty } = useFormDirty(
    { countedSets: initial.countedSets, extraSets: initial.extraSets, defaultSets: initial.defaultSets, commonRange: initial.commonRange },
    { countedSets, extraSets, defaultSets, commonRange },
  );
  // A stored count outside the chips (set elsewhere) still shows as selected.
  const setChoices = SET_CHOICES.includes(initial.defaultSets) ? SET_CHOICES : [...SET_CHOICES, initial.defaultSets].sort((a, b) => a - b);

  // A stored range outside the chips stays visible and selected.
  const rangeChoices = COMMON_RANGES.some((r) => rangeLabel(r) === rangeLabel(initial.commonRange)) ? COMMON_RANGES : [...COMMON_RANGES, initial.commonRange];

  const describe = (key: Parameters<typeof progressionSettingDescription>[0]) =>
    progressionSettingDescription(key, { enabled: true, useBodyWeight: true, countedSets, defaultSets, extraSets, commonRange });

  // `repMin`/`repMax` are the old device-wide range (before #137): kept as stored, not read; `commonRange` replaced it.
  const save = () => onSave({ repMin: initial.repMin, repMax: initial.repMax, countedSets, extraSets, defaultSets, commonRange });

  return (
    <Modal
      isOpen
      onClose={onClose}
      dirty={isDirty}
      title="Ustawienia sugestii" subtitle="Kiedy dołożyć, a kiedy trzymać poziom">
      <Text style={[styles.text, { color: c.textSub }]}>
        Podpowiedź pojawia się tylko wtedy, gdy warto dołożyć. Ciężar: gdy dwa razy z rzędu dojdziesz do górnej granicy we wszystkich liczonych seriach albo raz ją przekroczysz. Serię lub powtórzenie: gdy wynik stoi w miejscu. Po co najmniej 10 dniach bez treningu nic nie dokładaj. Poza tym trzymaj ten sam poziom.
      </Text>
      <Text style={[styles.label, { color: c.textMuted }]}>Zakres powtórzeń</Text>
      <View style={[styles.switch, { backgroundColor: c.surface2 }]}>
        {rangeChoices.map((r) => {
          const on = rangeLabel(commonRange) === rangeLabel(r);
          return (
            <Pressable hitSlop={HIT_SLOP_Y}
              key={rangeLabel(r)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              testID={`progression-range-${r ? rangeLabel(r) : "exercise"}`}
              onPress={() => setCommonRange(r)}
              style={[styles.switchBtn, r === null && styles.wide, on && { backgroundColor: c.a1 }]}
            >
              <Text numberOfLines={1} style={[styles.switchText, { color: on ? c.onAccent : c.textMuted }]}>{rangeLabel(r)}</Text>
            </Pressable>
          );
        })}
      </View>
      <View testID="progression-desc-commonRange" style={styles.section}>
        <Describe d={describe("commonRange")} />
      </View>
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
      <View testID="progression-desc-defaultSets" style={styles.section}>
        <Describe d={describe("defaultSets")} note="Możesz to zmienić przy każdym ćwiczeniu." />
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
      <View testID="progression-desc-countedSets">
        <Describe d={describe("countedSets")} />
      </View>
      <View style={styles.extra}>
        <Switch
          testID="progression-extra-sets"
          checked={extraSets}
          onChange={setExtraSets}
          label="Proponuj dodatkową serię"
          description={describe("extraSets").summary}
          example={describe("extraSets").example}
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
  summary: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 6 },
  example: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 17, marginTop: 2, opacity: 0.8 },
  extra: { marginTop: 16 },
  section: { marginBottom: 16 },
  wide: { flex: 2 },
  buttons: { flexDirection: "row", gap: 10, marginTop: 16 },
});
