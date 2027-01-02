import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { weightOn, STALE_DAYS } from "@/domain/bodyWeight";
import { localDayString } from "@/domain/workoutDates";
import { setBodyWeight } from "@/db/repositories";
import { UndoToast } from "@/features/workouts/UndoToast";
import { useUndoableSetDelete } from "@/features/workouts/useUndoableSetDelete";
import { StatsProgressChart } from "@/features/stats/StatsProgressChart";
import { useAction } from "@/providers";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Button, Icon, IconButton, ScreenContainer, ScreenHeader, useBarClearance } from "@/ui";
import { BodyWeightDialog } from "./BodyWeightDialog";
import { FirstWeight } from "./FirstWeight";
import { kgText, useBodyWeights } from "./bodyWeights";

const dayText = (date: string) => date.split("-").reverse().join(".");

/** "Waga" (#304): stale note, chart with a dot at every logged day, the log newest first. */
export function WeightScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const act = useAction();
  const clearance = useBarClearance();
  const all = useBodyWeights();
  const [editing, setEditing] = useState<{ date: string; kg: number | null } | null>(null);
  // The entry disappears at once and is deleted when "Cofnij" goes away, like a plan (ADR 023).
  const { pending, request, undo } = useUndoableSetDelete((p) => act((ctx) => setBodyWeight(ctx, p.id, null)));
  /** A weight typed for the day whose delete still waits replaces it: the late delete would take the new one. */
  const keepDay = (date: string) => {
    if (pending?.id === date) undo();
  };
  const log = pending ? all.filter((e) => e.date !== pending.id) : all;
  const today = localDayString(new Date());
  const latest = weightOn(log, today);
  const addToday = () => setEditing({ date: today, kg: log.find((e) => e.date === today)?.kg ?? log.at(-1)?.kg ?? null });
  const addButton = (
    <Button testID="weight-add" onPress={addToday} style={styles.add}>
      Dodaj dzisiejszą wagę
    </Button>
  );

  return (
    <View style={styles.flex}>
      <ScreenContainer>
        <ScreenHeader title="Waga" onBack={() => router.back()} />
        {log.length === 0 ? (
          <FirstWeight
            onSave={(kg) => {
              keepDay(today);
              act((ctx) => setBodyWeight(ctx, today, kg));
            }}
          />
        ) : null}
        {latest && latest.gapDays > STALE_DAYS ? (
          <View testID="weight-note" style={[styles.note, { backgroundColor: c.surface, borderColor: c.borderMed }]}>
            <Text style={[styles.noteText, { color: c.textSub }]}>
              {`Ostatni wpis ${latest.gapDays} dni temu. Wyniki liczone z wagi mogą być niedokładne.`}
            </Text>
            {addButton}
          </View>
        ) : null}
        {log.length > 0 ? (
          <>
            <StatsProgressChart label="Waga ciała" points={log.map((e) => ({ workoutId: e.date, workoutDate: `${e.date}T12:00:00`, value: e.kg }))} />
            <View style={styles.list}>
              {[...log].reverse().map((e) => (
                <View key={e.date} style={[styles.row, { backgroundColor: c.surface, borderColor: c.border }]}>
                  <Pressable accessibilityRole="button" testID={`weight-entry-${e.date}`} onPress={() => setEditing(e)} style={styles.rowMain}>
                    <Text style={[styles.rowText, tabularNums, { color: c.text }]}>{`${dayText(e.date)}: ${kgText(e.kg)}`}</Text>
                  </Pressable>
                  <IconButton label="Usuń wpis" variant="ghost" testID={`weight-delete-${e.date}`} onPress={() => request({ id: e.date })}>
                    <Icon name="trash" size={18} color={c.textMuted} />
                  </IconButton>
                </View>
              ))}
            </View>
            {addButton}
          </>
        ) : null}
      </ScreenContainer>
      {pending ? <UndoToast message="Usunięto wpis wagi" onUndo={undo} bottom={clearance + 8} /> : null}
      {editing ? <BodyWeightDialog date={editing.date} initialKg={editing.kg} onSaving={() => keepDay(editing.date)} onClose={() => setEditing(null)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  note: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 16 },
  noteText: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 19.5 },
  add: { marginTop: 12 },
  list: { gap: 8, marginTop: 16 },
  row: { flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, paddingLeft: 14, paddingRight: 4 },
  rowMain: { flex: 1, paddingVertical: 12 },
  rowText: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 21 },
});
