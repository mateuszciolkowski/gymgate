import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { COMMON_RANGES, progressionSettingDescription, rangeLabel, type CountedSets, type Pace, type ProgressionRange, type ProgressionSettings } from "@/domain/progression";
import { fonts, useTheme } from "@/theme";
import { Button, Modal, Switch, useFormDirty } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";

const COUNTED: Array<{ value: CountedSets; label: string }> = [
  { value: "heaviest", label: "Największy ciężar" },
  { value: "all", label: "Wszystkie serie" },
];
const PACES: Array<{ value: Pace; label: string }> = [
  { value: "sure", label: "Tylko pewne" },
  { value: "often", label: "Częściej" },
];
/** The kinds of suggestions, each with its own switch (ADR 114). */
const KINDS = [
  { key: "addWeight", label: "Większy ciężar", testID: "progression-add-weight" },
  { key: "addReps", label: "Więcej powtórzeń", testID: "progression-add-reps" },
  { key: "extraSets", label: "Dodatkowa seria", testID: "progression-extra-sets" },
  { key: "lighter", label: "Powrót i lżejszy start", testID: "progression-lighter" },
] as const;
const SET_CHOICES = [2, 3, 4, 5];

type Settings = ProgressionRange & Pick<ProgressionSettings, "defaultSets" | "commonRange">;

function Describe({ text }: { text: string }) {
  const { theme } = useTheme();
  return <Text style={[styles.summary, { color: theme.colors.textSub }]}>{text}</Text>;
}

/** "Zasady podpowiedzi" (PWA ProgressionSettingsModal): the rep range, the usual number of sets (#304), which sets count, how sure a suggestion must be and its kinds (ADR 020, 114). */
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
  const [pace, setPace] = useState<Pace>(initial.pace);
  const [kinds, setKinds] = useState({ addWeight: initial.addWeight, addReps: initial.addReps, extraSets: initial.extraSets, lighter: initial.lighter });
  const [defaultSets, setDefaultSets] = useState(initial.defaultSets);
  const [commonRange, setCommonRange] = useState(initial.commonRange);
  const { isDirty } = useFormDirty(
    { countedSets: initial.countedSets, pace: initial.pace, addWeight: initial.addWeight, addReps: initial.addReps, extraSets: initial.extraSets, lighter: initial.lighter, defaultSets: initial.defaultSets, commonRange: initial.commonRange },
    { countedSets, pace, ...kinds, defaultSets, commonRange },
  );
  // A stored count outside the chips (set elsewhere) still shows as selected.
  const setChoices = SET_CHOICES.includes(initial.defaultSets) ? SET_CHOICES : [...SET_CHOICES, initial.defaultSets].sort((a, b) => a - b);

  // A stored range outside the chips stays visible and selected.
  const rangeChoices = COMMON_RANGES.some((r) => rangeLabel(r) === rangeLabel(initial.commonRange)) ? COMMON_RANGES : [...COMMON_RANGES, initial.commonRange];

  const describe = (key: Parameters<typeof progressionSettingDescription>[0]) =>
    progressionSettingDescription(key, { countedSets, commonRange, pace });

  // `repMin`/`repMax` are the old device-wide range (before #137): kept as stored, not read; `commonRange` replaced it.
  const save = () => onSave({ repMin: initial.repMin, repMax: initial.repMax, countedSets, pace, ...kinds, defaultSets, commonRange });

  return (
    <Modal
      isOpen
      scroll
      onClose={onClose}
      dirty={isDirty} onSave={save}
      title="Zasady podpowiedzi" subtitle="Gdy wynik nie jest jasny, nic nie podpowiadamy">
      <Text style={[styles.label, { color: c.textMuted }]}>Kiedy podpowiadać</Text>
      <View style={[styles.switch, { backgroundColor: c.surface2 }]}>
        {PACES.map((o) => (
          <Pressable hitSlop={HIT_SLOP_Y}
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: pace === o.value }}
            testID={`progression-pace-${o.value}`}
            onPress={() => setPace(o.value)}
            style={[styles.switchBtn, pace === o.value && { backgroundColor: c.a1 }]}
          >
            <Text style={[styles.switchText, { color: pace === o.value ? c.onAccent : c.textMuted }]}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
      <View testID="progression-desc-pace" style={styles.section}>
        <Describe text={describe("pace")} />
      </View>
      <Text style={[styles.label, { color: c.textMuted }]}>Co podpowiadać</Text>
      <View style={styles.kinds}>
        {KINDS.map(({ key, label, testID }) => (
          <Switch key={key} testID={testID} checked={kinds[key]} onChange={(on) => setKinds({ ...kinds, [key]: on })} label={label} description={describe(key)} />
        ))}
      </View>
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
      <Text style={[styles.label, { color: c.textMuted }]}>Ile serii</Text>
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
      <Text style={[styles.label, { color: c.textMuted }]}>Które serie liczyć</Text>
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
  kinds: { gap: 12, marginBottom: 16 },
  section: { marginBottom: 16 },
  wide: { flex: 2 },
  buttons: { flexDirection: "row", gap: 10, marginTop: 16 },
});
