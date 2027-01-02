import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { parseBodyWeightInput, type BodyWeight } from "@/domain/bodyWeight";
import { formatNumber } from "@/domain/numberFormat";
import { dayLabel, type SettingsChange } from "@/domain/personSettings";
import { localDayString } from "@/domain/workoutDates";
import { StatsProgressChart } from "@/features/stats/StatsProgressChart";
import { UndoToast } from "@/features/workouts/UndoToast";
import { useUndoableSetDelete } from "@/features/workouts/useUndoableSetDelete";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Button, FormField, TextField } from "@/ui";

const SHOWN = 5;

/** A trainee's weight log in place (ADR 175, PWA ClientWeight): today's entry, or the one tapped below, in one field. */
export function ClientWeight({ log: stored, onChange }: { log: BodyWeight[]; onChange: (change: NonNullable<SettingsChange["bodyWeight"]>) => void }) {
  const c = useTheme().theme.colors;
  const today = localDayString(new Date());
  const [date, setDate] = useState(today);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [all, setAll] = useState(false);
  // As in the person's own log: gone at once, deleted when "Cofnij" goes away.
  const { pending, request, undo } = useUndoableSetDelete((p) => onChange({ date: p.id, kg: null }));
  const log = stored.filter((e) => e.date !== pending?.id);
  const pick = (day: string, kg: string) => {
    setDate(day);
    setText(kg);
    setError("");
  };
  const save = () => {
    const kg = parseBodyWeightInput(text);
    if (kg === null) return setError("Podaj wagę od 20 do 400 kg (co 0,1 kg)");
    if (pending?.id === date) undo(); // or the late delete would take the new weight
    onChange({ date, kg });
    pick(today, "");
  };
  const newest = [...log].reverse();
  return (
    <View style={styles.box}>
      <FormField label={date === today ? "Waga dzisiaj, kg" : `Waga ${dayLabel(date)}, kg`} error={error || undefined} style={styles.field}>
        {/* A tapped entry takes the focus: the field may be off the screen. */}
        <TextField key={date} autoFocus={date !== today} testID="client-weight-input" accessibilityLabel="Waga w kg" value={text} onChangeText={(v) => pick(date, v)} keyboardType="decimal-pad" maxLength={5} invalid={!!error} />
      </FormField>
      <View style={styles.buttons}>
        {date === today ? null : (
          <Button testID="client-weight-cancel" variant="secondary" onPress={() => pick(today, "")} style={styles.flex}>
            Anuluj
          </Button>
        )}
        <Button testID="client-weight-save" variant="secondary" disabled={!text.trim()} onPress={save} style={styles.flex}>
          Zapisz wagę
        </Button>
      </View>
      {log.length > 0 ? (
        <View>
          {(all ? newest : newest.slice(0, SHOWN)).map((e) => (
            <View key={e.date} style={styles.row}>
              <Pressable testID={`client-weight-${e.date}`} accessibilityRole="button" accessibilityLabel={`Popraw wpis ${dayLabel(e.date)}`} onPress={() => pick(e.date, formatNumber(e.kg, 1))} style={[styles.press, styles.flex]}>
                <Text style={[styles.text, tabularNums, { color: c.text }]}>{`${dayLabel(e.date)}: ${formatNumber(e.kg, 1)} kg`}</Text>
              </Pressable>
              <Pressable testID={`client-weight-delete-${e.date}`} accessibilityRole="button" accessibilityLabel={`Usuń wpis ${dayLabel(e.date)}`} onPress={() => request({ id: e.date })} style={styles.press}>
                <Text style={[styles.delete, { color: c.textMuted }]}>Usuń</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      {!all && log.length > SHOWN ? (
        <Button testID="client-weight-all" variant="secondary" onPress={() => setAll(true)}>
          {`Pokaż wszystkie (${log.length})`}
        </Button>
      ) : null}
      {log.length > 1 ? <StatsProgressChart label="Waga ciała" points={log.map((e) => ({ workoutId: e.date, workoutDate: `${e.date}T12:00:00`, value: e.kg }))} /> : null}
      {pending ? <UndoToast message="Usunięto wpis wagi" onUndo={undo} bottom={8} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  box: { gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  field: { marginBottom: 0 },
  buttons: { flexDirection: "row", gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  press: { minHeight: 44, justifyContent: "center" },
  text: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
  delete: { fontFamily: fonts.dmSans[700], fontSize: 13 },
});
