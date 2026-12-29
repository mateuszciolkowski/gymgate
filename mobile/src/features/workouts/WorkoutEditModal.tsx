import { useState } from "react";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { fmtDuration } from "@/domain/formatters";
import { durationBetween, hhmm, initialTimes, movedWorkoutDate } from "@/domain/workoutEdit";
import type { Workout } from "@/domain/types";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Button, FormField, Modal, showToast, Switch, useFormDirty } from "@/ui";
import { GymField } from "@/features/gyms/GymField";
import { PickerField } from "./PickerField";

export interface WorkoutDetailsPatch {
  workoutName: string;
  gymName: string;
  gymId: string | null;
  workoutDate: string;
  durationSeconds?: number;
  outsideGoal?: boolean;
}

interface Props {
  isOpen: boolean;
  workout: Workout;
  onClose: () => void;
  onSave: (patch: WorkoutDetailsPatch) => void;
}

const longDate = (d: Date) => d.toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" });
const atTime = (hm: string): Date => {
  const [h, m] = hm.split(":").map(Number);
  const d = new Date();
  d.setHours(h ?? 0, m ?? 0, 0, 0);
  return d;
};

/** Modal "Szczegóły treningu" (PWA WorkoutEditModal). Fields can be cleared (D-23); completed workouts also edit start/end. */
export function WorkoutEditModal({ isOpen, workout, onClose, onSave }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const completed = workout.status === "COMPLETED";
  const load = () => ({
    name: workout.workoutName ?? "",
    gym: { gymId: workout.gymId ?? null, gymName: workout.gymName ?? "" },
    day: new Date(workout.workoutDate),
    outsideGoal: !!workout.outsideGoal,
    ...initialTimes(workout.createdAt, workout.durationSeconds),
  });
  const [form, setForm] = useState(load);
  const [wasOpen, setWasOpen] = useState(false);
  // The dates become text, so a changed day or time counts.
  const { isDirty } = useFormDirty(JSON.parse(JSON.stringify(load())), JSON.parse(JSON.stringify(isOpen ? form : load())));
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) setForm(load());
  }
  const today = new Date();
  const total = durationBetween(form.start, form.end);

  const save = () => {
    const before = load();
    try {
      onSave({
        workoutName: form.name.trim(),
        ...form.gym,
        workoutDate: movedWorkoutDate(workout.workoutDate, form.day),
        // Only a time the person changed: another edit must not invent or round the duration.
        ...(completed && (form.start !== before.start || form.end !== before.end) && { durationSeconds: total }),
        ...(form.outsideGoal !== before.outsideGoal && { outsideGoal: form.outsideGoal }),
      });
      onClose();
    } catch {
      showToast("Nie udało się zapisać zmian");
    }
  };

  const input = [styles.input, { backgroundColor: c.surface2, borderColor: c.borderMed, color: c.text }];
  return (
    <Modal isOpen={isOpen} onClose={onClose} dirty={isDirty} onSave={save} title="Szczegóły treningu" subtitle={completed ? "Zakończony trening" : "Trening w toku"}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.scroll}>
        <FormField label="Nazwa treningu">
          <TextInput testID="edit-name" value={form.name} onChangeText={(name) => setForm((f) => ({ ...f, name }))} placeholder="Nazwa treningu" placeholderTextColor={c.textMuted} selectionColor={c.a1} style={input} />
        </FormField>
        <FormField label="Siłownia" optional>
          <GymField testID="edit-gym" value={form.gym} onChange={(gym) => setForm((f) => ({ ...f, gym }))} />
        </FormField>
        <FormField label="Data treningu">
          <PickerField mode="date" testID="edit-date" value={form.day} label={longDate(form.day)} maximumDate={today} onChange={(day) => setForm((f) => ({ ...f, day }))} />
        </FormField>

        {completed ? (
          <View style={[styles.times, { borderTopColor: c.border }]}>
            <Text style={[styles.sectionLabel, { color: c.textMuted }]}>Czas treningu</Text>
            <View style={styles.timeRow}>
              <View style={styles.timeCol}>
                <Text style={[styles.timeLabel, { color: c.textMuted }]}>Rozpoczęcie</Text>
                <PickerField mode="time" testID="edit-start" value={atTime(form.start)} label={form.start} onChange={(d) => setForm((f) => ({ ...f, start: hhmm(d) }))} />
              </View>
              <View style={styles.timeCol}>
                <Text style={[styles.timeLabel, { color: c.textMuted }]}>Zakończenie</Text>
                <PickerField mode="time" testID="edit-end" value={atTime(form.end)} label={form.end} onChange={(d) => setForm((f) => ({ ...f, end: hhmm(d) }))} />
              </View>
            </View>
            <Text testID="edit-total" style={[styles.total, tabularNums, { color: c.a2 }]}>
              Czas całkowity: {fmtDuration(total)}
            </Text>
          </View>
        ) : null}

        <Switch
          testID="edit-goal"
          checked={!form.outsideGoal}
          onChange={(on) => setForm((f) => ({ ...f, outsideGoal: !on }))}
          label="Licz do celu tygodnia"
          description={form.outsideGoal ? "Ten trening nie zalicza tygodnia. W statystykach zostaje." : "Ten trening zalicza tydzień."}
        />

        <View style={[styles.buttons, { borderTopColor: c.border }]}>
          <Button variant="secondary" testID="edit-cancel" onPress={onClose}>
            Anuluj
          </Button>
          <Button style={styles.grow} disabled={!isDirty} testID="edit-save" onPress={save}>
            Zapisz zmiany
          </Button>
        </View>
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  input: { minHeight: 46, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderWidth: 1, fontFamily: fonts.dmSans[400], fontSize: 14 },
  times: { borderTopWidth: 1, paddingTop: 12, marginBottom: 14 },
  sectionLabel: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, marginBottom: 8 },
  timeRow: { flexDirection: "row", gap: 12 },
  timeCol: { flex: 1, minWidth: 0 },
  timeLabel: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 18, marginBottom: 4 },
  total: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, marginTop: 8 },
  grow: { flex: 1 },
  buttons: { flexDirection: "row", gap: 10, marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
});
