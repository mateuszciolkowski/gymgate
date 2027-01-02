import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { isValidRepRange, MAX_REPS_SETTING, type RepRange } from "@/domain/progression";
import { fonts, useTheme } from "@/theme";
import { setsWord } from "@/domain/formatters";
import { Button, FormField, Modal, Segments, Switch, TextField, useFormDirty } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";

const MEASURES = [{ id: "reps", label: "Powtórzenia" }, { id: "time", label: "Czas" }] as const;
const SET_CHOICES = [1, 2, 3, 4, 5, 6];

/** "Serie i powtórzenia": rep range and planned sets of one exercise (#137, #304; PWA RepRangeModal): the assistant suggests within them. */
export function RepRangeModal({
  initial,
  fallback,
  initialSets,
  defaultSets,
  suggests,
  timed = false,
  measureLabel = "Co zapisujesz w serii",
  onSetTimed,
  onSave,
  onClose,
}: {
  initial: RepRange;
  /** Default of the exercise's kind; "Domyślny" goes back to it. */
  fallback: RepRange;
  /** Planned working sets of the exercise now, and the user's default (#304). */
  initialSets: number;
  defaultSets: number;
  /** Whether this exercise gets suggestions (ADR 114); null = they are off for every exercise, so nothing is asked here. */
  suggests: boolean | null;
  /** Measured in time (#591): no rep range and no suggestions then. */
  timed?: boolean;
  /** Said otherwise when the exercise is somebody else's (D-231). */
  measureLabel?: string;
  /** Called on "Zapisz" when the choice between time and repetitions changed. */
  onSetTimed: (timed: boolean) => void;
  /** null = use the default again. */
  onSave: (range: RepRange | null, sets: number | null, suggests: boolean) => void;
  onClose: () => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [repMin, setRepMin] = useState(String(initial.repMin));
  const [repMax, setRepMax] = useState(String(initial.repMax));
  const [sets, setSets] = useState(initialSets);
  const [on, setOn] = useState(suggests ?? true);
  const [inTime, setInTime] = useState(timed);
  const [error, setError] = useState("");
  const { isDirty } = useFormDirty({ repMin: String(initial.repMin), repMax: String(initial.repMax), sets: initialSets, on: suggests ?? true, inTime: timed }, { repMin, repMax, sets, on, inTime });
  // An own count above the chips (1–10 is valid) still shows as selected.
  const setChoices = SET_CHOICES.includes(initialSets) ? SET_CHOICES : [...SET_CHOICES, initialSets];

  const save = () => {
    // A range that is not on the screen stays as it was.
    const next = inTime ? initial : { repMin: Number(repMin), repMax: Number(repMax) };
    if (!isValidRepRange(next)) {
      setError(`Podaj zakres od 1 do ${MAX_REPS_SETTING}, dolna granica nie większa niż górna`);
      return;
    }
    if (inTime !== timed) onSetTimed(inTime);
    onSave(next.repMin === fallback.repMin && next.repMax === fallback.repMax ? null : next, sets === defaultSets ? null : sets, on);
  };

  return (
    <Modal
      isOpen
      scroll
      onClose={onClose}
      dirty={isDirty} onSave={save}
      title={inTime ? "Serie i czas" : "Serie i powtórzenia"}
      subtitle={inTime ? undefined : "Według nich działają sugestie"}
    >
      <Text style={[styles.label, { color: c.textMuted }]}>{measureLabel}</Text>
      <View style={styles.measure}>
        <Segments testID="rep-range-measure" options={MEASURES} value={inTime ? "time" : "reps"} onChange={(id) => setInTime(id === "time")} />
      </View>
      <Text style={[styles.text, { color: c.textSub }]}>
        Domyślnie: {defaultSets}{inTime ? ` ${setsWord(defaultSets)}` : ` × ${fallback.repMin}-${fallback.repMax} powt.`}
      </Text>
      <Text style={[styles.label, { color: c.textMuted }]}>Liczba serii</Text>
      <View testID="rep-range-sets" style={[styles.switch, { backgroundColor: c.surface2 }]}>
        {setChoices.map((n) => (
          <Pressable hitSlop={HIT_SLOP_Y}
            key={n}
            accessibilityRole="button"
            accessibilityState={{ selected: sets === n }}
            testID={`rep-range-sets-${n}`}
            onPress={() => setSets(n)}
            style={[styles.switchBtn, sets === n && { backgroundColor: c.a1 }]}
          >
            <Text style={[styles.switchText, { color: sets === n ? c.onAccent : c.textMuted }]}>{n}</Text>
          </Pressable>
        ))}
      </View>
      {inTime ? null : <View style={styles.range}>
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
      </View>}
      {suggests !== null && !inTime && <Switch testID="rep-range-suggests" checked={on} onChange={setOn} label="Podpowiedzi przy tym ćwiczeniu" />}
      <View style={styles.buttons}>
        <Button variant="secondary" onPress={() => onSave(null, null, true)} testID="rep-range-default" style={styles.flex}>
          Domyślny
        </Button>
        <Button onPress={save} disabled={!isDirty} testID="rep-range-save" style={styles.flex}>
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
  measure: { marginBottom: 16 },
  switch: { flexDirection: "row", padding: 2, borderRadius: 8, marginBottom: 16 },
  switchBtn: { flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: 8 },
  switchText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  range: { flexDirection: "row", gap: 12 },
  buttons: { flexDirection: "row", gap: 10, marginTop: 16 },
});
