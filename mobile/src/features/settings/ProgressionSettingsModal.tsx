import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { COMMON_RANGES, progressionSettingDescription, rangeLabel, type CountedSets, type ProgressionRange, type ProgressionSettings } from "@/domain/progression";
import { fonts, useTheme } from "@/theme";
import { Button, Modal, Switch, useFormDirty } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";

const COUNTED: Array<{ value: CountedSets; label: string }> = [
  { value: "heaviest", label: "Największy ciężar" },
  { value: "all", label: "Wszystkie serie" },
];
const SET_CHOICES = [2, 3, 4, 5];

type Settings = ProgressionRange & Pick<ProgressionSettings, "defaultSets" | "commonRange">;

function Describe({ text }: { text: string }) {
  const { theme } = useTheme();
  return <Text style={[styles.summary, { color: theme.colors.textSub }]}>{text}</Text>;
}

/** "Ustawienia sugestii" (PWA ProgressionSettingsModal): the rep range, the usual number of sets (#304), which sets count and the extra set (ADR 020). */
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
    progressionSettingDescription(key, { countedSets, commonRange });

  // `repMin`/`repMax` are the old device-wide range (before #137): kept as stored, not read; `commonRange` replaced it.
  const save = () => onSave({ repMin: initial.repMin, repMax: initial.repMax, countedSets, extraSets, defaultSets, commonRange });

  return (
    <Modal
      isOpen
      scroll
      onClose={onClose}
      dirty={isDirty} onSave={save}
      title="Ustawienia sugestii" subtitle="Dołożysz, gdy dwa razy z rzędu trafisz w górę zakresu">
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
        <Describe text={describe("commonRange")} />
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
        <Describe text={describe("defaultSets")} />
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
        <Describe text={describe("countedSets")} />
      </View>
      <View style={styles.extra}>
        <Switch
          testID="progression-extra-sets"
          checked={extraSets}
          onChange={setExtraSets}
          label="Dodatkowa seria"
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
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, marginBottom: 6 },
  switch: { flexDirection: "row", padding: 2, borderRadius: 8 },
  switchBtn: { flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: 8 },
  switchText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  summary: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 6 },
  extra: { marginTop: 16 },
  section: { marginBottom: 16 },
  wide: { flex: 2 },
  buttons: { flexDirection: "row", gap: 10, marginTop: 16 },
});
