import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { formatRest, parseTimerInput, restRemaining, TIMER_PRESET_MINUTES } from "@/domain/restTimer";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Button, FormField, Modal, TextField } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";
import { useCountdownClock } from "./CountdownChip";
import { startCustomTimer, stopCustomTimer, useCustomTimer } from "./customTimerStore";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  workoutId: string;
}

/** Sets the timer (#607, PWA CustomTimerSheet): a tap on 1 to 4 min starts it at once, "Własny czas" asks for the time. */
export function CustomTimerSheet({ isOpen, onClose, workoutId }: Props) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Timer" maxWidth="sm" scroll>
      <TimerChoice onClose={onClose} workoutId={workoutId} />
    </Modal>
  );
}

function TimerChoice({ onClose, workoutId }: Omit<Props, "isOpen">) {
  const { theme } = useTheme();
  const c = theme.colors;
  const timer = useCustomTimer();
  const endAt = timer?.workoutId === workoutId ? timer.endAt : null;
  const now = useCountdownClock(endAt);
  const left = endAt === null ? 0 : restRemaining(endAt, now);
  const [own, setOwn] = useState(false);
  const [minutes, setMinutes] = useState("");
  const [seconds, setSeconds] = useState("");
  const [error, setError] = useState<string | null>(null);

  const start = (total: number) => {
    startCustomTimer(workoutId, total);
    onClose();
  };
  const submit = () => {
    const total = parseTimerInput(minutes, seconds);
    if (total === null) setError("Wpisz czas od 1 sekundy do 60 minut");
    else start(total);
  };
  const field = (testID: string, label: string, value: string, onChange: (t: string) => void, autoFocus = false) => (
    <FormField label={label} style={styles.field}>
      <TextField testID={testID} accessibilityLabel={label} autoFocus={autoFocus} keyboardType="number-pad" maxLength={2} value={value} invalid={!!error} onChangeText={onChange} onSubmitEditing={submit} />
    </FormField>
  );

  return (
    <View style={styles.root}>
      {left > 0 ? (
        <View style={styles.running}>
          <Text style={[styles.left, { color: c.textSub }]}>
            Zostało <Text testID="timer-left" style={[styles.time, tabularNums, { color: c.text }]}>{formatRest(left)}</Text>
          </Text>
          <Button variant="secondary" testID="timer-stop" onPress={() => { stopCustomTimer(); onClose(); }}>
            Zatrzymaj
          </Button>
        </View>
      ) : null}
      <View>
        {left > 0 ? <Text style={[styles.again, { color: c.textSub }]}>Zacznij od nowa</Text> : null}
        <View style={styles.row}>
          {TIMER_PRESET_MINUTES.map((m) => (
            <Button key={m} variant="secondary" size="lg" testID={`timer-${m}`} style={styles.preset} onPress={() => start(m * 60)}>
              {`${m} min`}
            </Button>
          ))}
        </View>
      </View>
      {own ? (
        <View>
          <View style={styles.row}>
            {field("timer-minutes", "Minuty", minutes, setMinutes, true)}
            {field("timer-seconds", "Sekundy", seconds, setSeconds)}
          </View>
          {error ? <Text accessibilityRole="alert" style={[styles.error, { color: c.error }]}>{error}</Text> : null}
          <Button size="lg" fullWidth testID="timer-start" style={styles.start} onPress={submit}>
            Włącz timer
          </Button>
        </View>
      ) : (
        <Button variant="secondary" size="lg" fullWidth testID="timer-own" onPress={() => setOwn(true)}>
          Własny czas
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 16 },
  running: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  left: { flexShrink: 1, fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
  time: { fontFamily: fonts.dmSans[700], fontSize: 20, lineHeight: 26 },
  again: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginBottom: 8 },
  row: { flexDirection: "row", gap: 8 },
  preset: { flex: 1, paddingHorizontal: 0 },
  field: { flex: 1, marginBottom: 0 },
  error: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 18, marginTop: 6 },
  start: { marginTop: 16 },
});
