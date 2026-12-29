import { useEffect, useSyncExternalStore } from "react";
import { formatRest, REST_GRACE_MS, restRemaining } from "@/utils/restTimer";
import { useCountdownClock } from "./countdown";
import { CountdownChip } from "./CountdownChip";
import { stopCustomTimer, useCustomTimer } from "./customTimerStore";

const onVisibility = (l: () => void) => {
  document.addEventListener("visibilitychange", l);
  return () => document.removeEventListener("visibilitychange", l);
};
const isVisible = () => document.visibilityState === "visible";

/** "Timer 4:32 ✕" above the action bar (#607). "Koniec czasu" goes away only after it was on the screen for a moment, so an end missed in the background is seen. */
export function CustomTimerChip({ workoutId }: { workoutId: string }) {
  const timer = useCustomTimer();
  const endAt = timer?.workoutId === workoutId ? timer.endAt : null;
  const now = useCountdownClock(endAt);
  const visible = useSyncExternalStore(onVisibility, isVisible);
  const done = endAt !== null && now >= endAt;

  useEffect(() => {
    if (!done || !visible) return;
    const id = setTimeout(stopCustomTimer, REST_GRACE_MS);
    return () => clearTimeout(id);
  }, [done, visible, endAt]);

  if (endAt === null) return null;
  return (
    <CountdownChip
      testId="custom-timer"
      label={done ? "Koniec czasu" : "Timer"}
      time={done ? undefined : formatRest(restRemaining(endAt, now))}
      done={done}
      closeLabel={done ? "Zamknij timer" : "Zatrzymaj timer"}
      onClose={stopCustomTimer}
    />
  );
}
