import { useEffect, useState } from "react";
import { Keyboard, StyleSheet, Text, View } from "react-native";
import { MAX_NOTE, parseTip, waitingTips, type CoachTip, type CoachTips } from "@/domain/coachTip";
import { formatNumber } from "@/domain/numberFormat";
import type { Workout } from "@/domain/types";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Button, FormField, showToast, TextField } from "@/ui";
import { useCoachApi } from "./coachApi";
import { message, Note, shortDate, useCard } from "./parts";
import type { TrainedExercise } from "./trainedExercises";

const EMPTY = { weight: null, reps: null, note: null };

/** What the coach asks for at the trainee's next workout with this exercise (ADR 177, PWA ClientTip): a set to do, own words, or both. */
export function ClientTip({ clientId, exercise: { id, bodyweight, timed }, workouts }: { clientId: string; exercise: TrainedExercise; workouts: Workout[] }) {
  const c = useTheme().theme.colors;
  const card = useCard();
  const api = useCoachApi();
  const [tips, setTips] = useState<CoachTips | null>(null);
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fill = (tip: Omit<CoachTip, "at">) => {
    setWeight(tip.weight === null ? "" : formatNumber(tip.weight));
    setReps(tip.reps === null ? "" : String(tip.reps));
    setNote(tip.note ?? "");
  };

  useEffect(() => {
    let current = true;
    api.tips(clientId).then(
      (fresh) => {
        if (!current) return;
        setTips(fresh);
        fill(waitingTips(fresh, workouts)[id] ?? EMPTY);
      },
      (e) => {
        if (current) setError(message(e));
      },
    );
    return () => {
      current = false;
    };
  }, [api, clientId, id, workouts]);

  const sent = tips?.[id];
  const waiting = tips ? waitingTips(tips, workouts)[id] : undefined;
  const send = async (tip: Omit<CoachTip, "at">, done: string) => {
    setBusy(true);
    setError("");
    Keyboard.dismiss();
    try {
      setTips(await api.saveTip(clientId, id, tip));
      fill(tip);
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
    void send(tip, "Wysłano");
  };
  const empty = !weight.trim() && !reps.trim() && !note.trim();

  return (
    <View style={[card, styles.card]}>
      <View>
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Na następny trening</Text>
        <Note>{waiting ? `Wysłano ${shortDate(waiting.at)}, czeka na trening z tym ćwiczeniem` : sent ? `Poprzednia wiadomość (${shortDate(sent.at)}) była już na treningu` : "Podopieczny zobaczy to raz, przy tym ćwiczeniu"}</Note>
      </View>
      {timed ? null : (
        <View style={styles.row}>
          <FormField label={bodyweight ? "Dołożony ciężar, kg" : "Ciężar, kg"} style={styles.field}>
            <TextField testID="client-tip-weight" accessibilityLabel="Ciężar w kg" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" maxLength={7} style={tabularNums} />
          </FormField>
          <FormField label="Powtórzenia" style={styles.field}>
            <TextField testID="client-tip-reps" accessibilityLabel="Powtórzenia" value={reps} onChangeText={setReps} keyboardType="number-pad" maxLength={4} style={tabularNums} />
          </FormField>
        </View>
      )}
      <FormField label="Uwaga" style={styles.note}>
        <TextField testID="client-tip-note" accessibilityLabel="Uwaga" value={note} onChangeText={setNote} placeholder="Napisz, co chcesz przekazać" multiline maxLength={MAX_NOTE} textAlignVertical="top" style={styles.words} />
      </FormField>
      {error ? <Note tone="error">{error}</Note> : null}
      <View style={styles.row}>
        {waiting ? (
          <Button testID="client-tip-undo" variant="secondary" disabled={busy} onPress={() => void send(EMPTY, "Cofnięto")} style={styles.flex}>
            Cofnij wiadomość
          </Button>
        ) : null}
        <Button testID="client-tip-send" disabled={busy || !tips || empty} onPress={submit} style={styles.flex}>
          {waiting ? "Wyślij zmianę" : "Wyślij"}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  row: { flexDirection: "row", gap: 10 },
  field: { flex: 1, marginBottom: 0 },
  note: { marginBottom: 0 },
  words: { minHeight: 84 },
  flex: { flex: 1 },
});
