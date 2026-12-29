import { useEffect, useRef } from "react";
import { adjustRest, dismissRest, useRestTimer } from "./restTimerStore";
import { chipButton, useCountdownClock } from "./countdown";
import { CountdownChip } from "./CountdownChip";
import { signalEnd } from "@/utils/endSignal";
import { formatRest, REST_ADJUST_SECONDS, restPhase, restRemaining } from "@/utils/restTimer";

/**
 * Rest countdown after a saved set (#339), a small chip above the action bar: remaining time from the end time,
 * −15 s / +15 s, dismiss. At 0 it vibrates and beeps once (if the sound is on), shows "Koniec przerwy" for a moment and goes away.
 */
export function RestTimerChip({ workoutId }: { workoutId: string }) {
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
  const surface = { background: "var(--gg-surface)", color: "var(--gg-text)" };
  return (
    <CountdownChip
      testId="rest-timer"
      label={done ? "Koniec przerwy" : "Przerwa"}
      time={formatRest(restRemaining(endAt, now))}
      done={done}
      left={Math.max(0, Math.min(1, (endAt - now) / rest!.total))}
      closeLabel="Zamknij timer przerwy"
      onClose={dismissRest}
    >
      {!done && (
        <>
          <button type="button" aria-label="Skróć przerwę o 15 sekund" className={chipButton} onClick={() => adjustRest(-REST_ADJUST_SECONDS)} style={surface}>
            −15
          </button>
          <button type="button" aria-label="Wydłuż przerwę o 15 sekund" className={chipButton} onClick={() => adjustRest(REST_ADJUST_SECONDS)} style={surface}>
            +15
          </button>
        </>
      )}
    </CountdownChip>
  );
}
