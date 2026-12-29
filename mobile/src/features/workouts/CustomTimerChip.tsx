import { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { formatRest, REST_GRACE_MS, restRemaining } from "@/domain/restTimer";
import { CountdownChip, useCountdownClock } from "./CountdownChip";
import { stopCustomTimer, useCustomTimer } from "./customTimerStore";

const onAppState = (l: () => void) => {
  const sub = AppState.addEventListener("change", l);
  return () => sub.remove();
};
const isOpen = () => AppState.currentState !== "background";

/** "Timer 4:32 ✕" above the action bar (#607, PWA CustomTimerChip). "Koniec czasu" goes away only after it was on the screen for a moment, so an end missed in the background is seen. */
export function CustomTimerChip({ workoutId }: { workoutId: string }) {
  const timer = useCustomTimer();
  const endAt = timer?.workoutId === workoutId ? timer.endAt : null;
  const now = useCountdownClock(endAt);
  const visible = useSyncExternalStore(onAppState, isOpen);
  const done = endAt !== null && now >= endAt;

  useEffect(() => {
    if (!done || !visible) return;
    const id = setTimeout(stopCustomTimer, REST_GRACE_MS);
    return () => clearTimeout(id);
  }, [done, visible, endAt]);

  if (endAt === null) return null;
  return (
    <CountdownChip
      testID="custom-timer"
      label={done ? "Koniec czasu" : "Timer"}
      time={done ? undefined : formatRest(restRemaining(endAt, now))}
      done={done}
      leftMs={endAt - now}
      closeLabel={done ? "Zamknij timer" : "Zatrzymaj timer"}
      onClose={stopCustomTimer}
    />
  );
}
