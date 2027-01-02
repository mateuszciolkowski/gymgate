import { useEffect, useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import { MAX_NOTE, parseTip, suggestionText, suggestsSet, waitingTips, type CoachTip, type CoachTips } from "@/domain/coachTip";
import { formatNumber } from "@/domain/numberFormat";
import type { Workout } from "@/domain/types";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Button, FormField, Modal, showToast, TextField } from "@/ui";
import { useCoachApi } from "./coachApi";
import { message, Note, useCard } from "./parts";
import { lastText, type TrainedExercise } from "./trainedExercises";

const EMPTY = { weight: null, reps: null, note: null };

/**
 * What the coach suggests for the trainee's next workout with this exercise (ADR 177, PWA ClientTip): one button, a short window, and once it
 * is sent, what is waiting in place of the button.
 */
export function ClientTip({ clientId, exercise, workouts }: { clientId: string; exercise: TrainedExercise; workouts: Workout[] }) {
  const { id, name, bodyweight, timed } = exercise;
  const c = useTheme().theme.colors;
  const card = useCard();
  const api = useCoachApi();
  const [tips, setTips] = useState<CoachTips | null>(null);
  const [open, setOpen] = useState(false);
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    api.tips(clientId).then(
      (fresh) => {
        if (current) setTips(fresh);
      },
      (e) => {
        if (current) setError(message(e));
      },
    );
    return () => {
      current = false;
    };
  }, [api, clientId, attempt]);

  const waiting = tips ? waitingTips(tips, workouts)[id] : undefined;
  const start = { weight: waiting?.weight ? formatNumber(waiting.weight) : "", reps: waiting?.reps ? String(waiting.reps) : "", note: waiting?.note ?? "" };
  const show = () => {
    setWeight(start.weight);
    setReps(start.reps);
    setNote(start.note);
    setError("");
    setOpen(true);
  };
  const send = async (tip: Omit<CoachTip, "at">, done: string) => {
    setBusy(true);
    setError("");
    Keyboard.dismiss();
    try {
      setTips(await api.saveTip(clientId, id, tip));
      setOpen(false);
      showToast(done);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  const submit = () => {
    const tip = parseTip(weight, reps, note);
    if (!tip) return setError("Podaj ciężar większy od 0 i całą liczbę powtórzeń");
    void send(tip, "Wysłano sugestię");
  };
  const empty = !weight.trim() && !reps.trim() && !note.trim();
  const dirty = weight !== start.weight || reps !== start.reps || note !== start.note;
  const last = lastText(workouts, exercise);

  if (!tips && error) {
    return (
      <View style={[styles.place, styles.actions]}>
        <Note tone="error">{error}</Note>
        <Button testID="client-tip-retry" variant="secondary" onPress={() => { setError(""); setAttempt((n) => n + 1); }}>Spróbuj ponownie</Button>
      </View>
    );
  }
  return (
    <>
      {waiting ? (
        <Pressable testID="client-tip-waiting" accessibilityRole="button" onPress={show} style={[card, styles.waiting]}>
          <View style={styles.flex}>
            <Note>Sugestia na następny trening</Note>
            {suggestsSet(waiting) ? <Text style={[styles.set, tabularNums, { color: c.text }]}>{suggestionText(waiting, "kg")}</Text> : null}
            {waiting.note ? <Text style={[styles.words, { color: c.textSub }]}>{waiting.note}</Text> : null}
          </View>
          <Text style={[styles.change, { color: c.a2 }]}>Zmień</Text>
        </Pressable>
      ) : (
        <Button testID="client-tip-open" disabled={!tips} onPress={show} style={styles.place}>Dodaj sugestię podopiecznemu</Button>
      )}
      <Modal isOpen={open} onClose={() => setOpen(false)} title="Sugestia" subtitle={name} dirty={dirty} scroll>
        <View style={styles.form}>
          {timed ? null : (
            <View style={styles.numbers}>
              <View style={styles.row}>
                <FormField label={bodyweight ? "Dołożony ciężar, kg" : "Ciężar, kg"} style={styles.field}>
                  <TextField testID="client-tip-weight" accessibilityLabel="Ciężar w kg" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" maxLength={7} style={tabularNums} />
                </FormField>
                <FormField label="Powtórzenia" style={styles.field}>
                  <TextField testID="client-tip-reps" accessibilityLabel="Powtórzenia" value={reps} onChangeText={setReps} keyboardType="number-pad" maxLength={4} style={tabularNums} />
                </FormField>
              </View>
              {last ? <Note>{`Ostatnio ${last}`}</Note> : null}
            </View>
          )}
          <FormField label={timed ? "Notatka" : "Notatka, jeśli chcesz"} style={styles.note}>
            <TextField testID="client-tip-note" accessibilityLabel="Notatka" value={note} onChangeText={setNote} placeholder="Np. super ci idzie, schodź niżej" multiline maxLength={MAX_NOTE} textAlignVertical="top" style={styles.area} />
          </FormField>
          {error ? <Note tone="error">{error}</Note> : null}
          <View style={styles.actions}>
            <Button testID="client-tip-send" disabled={busy || empty || !dirty} onPress={submit}>Wyślij</Button>
            {waiting ? <Button testID="client-tip-undo" variant="secondary" disabled={busy} onPress={() => void send(EMPTY, "Usunięto sugestię")}>Usuń sugestię</Button> : null}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  place: { marginTop: 12, marginBottom: 16 },
  waiting: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginTop: 12, marginBottom: 16 },
  flex: { flex: 1 },
  set: { fontFamily: fonts.dmSans[700], fontSize: 16, lineHeight: 24, marginTop: 4 },
  words: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21, marginTop: 4 },
  change: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  form: { gap: 16 },
  numbers: { gap: 8 },
  row: { flexDirection: "row", gap: 10 },
  field: { flex: 1, marginBottom: 0 },
  note: { marginBottom: 0 },
  area: { minHeight: 64 },
  actions: { gap: 10 },
});
