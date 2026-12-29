import { useEffect, useRef } from "react";
import { Pressable } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { formatRest, REST_ADJUST_SECONDS, restPhase, restRemaining } from "@/domain/restTimer";
import { useTheme } from "@/theme";
import { signalEnd } from "@/ui/haptics";
import { chipStyles, CountdownChip, useCountdownClock } from "./CountdownChip";
import { adjustRest, dismissRest, useRestTimer } from "./restTimerStore";

/**
 * Rest countdown after a saved set (#339, PWA RestTimerChip), a small chip above the action bar: remaining time from
 * the end time, −15 s / +15 s, dismiss. At 0 it vibrates once, shows "Koniec przerwy" for a moment and goes away.
 */
export function RestTimerChip({ workoutId }: { workoutId: string }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const rest = useRestTimer();
  const notified = useRef<number | null>(null);
  const endAt = rest && rest.workoutId === workoutId ? rest.endAt : null;
  const now = useCountdownClock(endAt);

  const phase = endAt === null ? null : restPhase(endAt, now);
  useEffect(() => {
    if (endAt === null || phase === null) return;
    if (phase === "expired") dismissRest();
    else if (phase === "done" && notified.current !== endAt) {
      notified.current = endAt;
      signalEnd();
    }
  }, [endAt, phase]);

  if (endAt === null || phase === null || phase === "expired") return null;
  const done = phase === "done";
  const button = (testID: string, label: string, onPress: () => void, text: string) => (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={[chipStyles.button, { backgroundColor: c.surface }]}>
      <Text style={[chipStyles.buttonText, { color: c.text }]}>{text}</Text>
    </Pressable>
  );
  return (
    <CountdownChip
      testID="rest-timer"
      label={done ? "Koniec przerwy" : "Przerwa"}
      time={formatRest(restRemaining(endAt, now))}
      done={done}
      leftMs={endAt - now}
      closeLabel="Zamknij timer przerwy"
      onClose={dismissRest}
    >
      {done ? null : button("rest-timer-minus", "Skróć przerwę o 15 sekund", () => adjustRest(-REST_ADJUST_SECONDS), "−15")}
      {done ? null : button("rest-timer-plus", "Wydłuż przerwę o 15 sekund", () => adjustRest(REST_ADJUST_SECONDS), "+15")}
    </CountdownChip>
  );
}
