import { useEffect, useRef, useState } from "react";
import { adjustRest, dismissRest, useRestTimer } from "./restTimerStore";
import { loadRestSound } from "@/utils/progressionStore";
import { playRestSound } from "@/utils/restSound";
import { formatRest, REST_ADJUST_SECONDS, restPhase, restRemaining } from "@/utils/restTimer";

const TICK_MS = 250;
const VIBRATION = [200, 100, 200];

/** Short pulse where the browser allows it (not iOS Safari); the beep covers iOS. */
const vibrate = () => {
  try {
    navigator.vibrate?.(VIBRATION);
  } catch {
    // a browser without vibration, or one that refuses it before a tap
  }
};

const small = "gg-btn min-w-11 h-9 px-2 rounded-full text-[13px] font-bold cursor-pointer num-tabular";

/**
 * Rest countdown after a saved set (#339), a small chip above the action bar: remaining time from the end time,
 * −15 s / +15 s, dismiss. At 0 it vibrates and beeps once (if the sound is on), shows "Koniec przerwy" for a moment and goes away.
 */
export function RestTimerChip({ workoutId }: { workoutId: string }) {
  const rest = useRestTimer();
  const [now, setNow] = useState(() => Date.now());
  const notified = useRef<number | null>(null);
  const endAt = rest && rest.workoutId === workoutId ? rest.endAt : null;

  useEffect(() => {
    if (endAt === null) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, TICK_MS);
    return () => clearInterval(id);
  }, [endAt]);

  const phase = endAt === null ? null : restPhase(endAt, now);
  useEffect(() => {
    if (endAt === null || phase === null) return;
    if (phase === "expired") dismissRest();
    else if (phase === "done" && notified.current !== endAt) {
      notified.current = endAt;
      vibrate();
      if (loadRestSound()) playRestSound();
    }
  }, [endAt, phase]);

  if (endAt === null || phase === null || phase === "expired") return null;
  const done = phase === "done";
  return (
    <div
      data-testid="rest-timer"
      role="timer"
      aria-label={done ? "Koniec przerwy" : "Przerwa"}
      className="flex items-center gap-1 rounded-full pl-3 pr-1.5 py-1 pointer-events-auto"
      style={{
        background: done ? "var(--gg-a1)" : "var(--gg-nav-bg)",
        color: done ? "var(--gg-on-accent)" : "var(--gg-text)",
        border: "1px solid var(--gg-border-med)",
        boxShadow: "var(--gg-shadow-elevated)",
        backdropFilter: "blur(20px)",
      }}
    >
      <span className="text-[13px] font-bold mr-1">{done ? "Koniec przerwy" : "Przerwa"}</span>
      <span className="text-[18px] font-extrabold num-tabular min-w-[3ch] text-center" aria-live="off">{formatRest(restRemaining(endAt, now))}</span>
      {!done && (
        <>
          <button type="button" aria-label="Skróć przerwę o 15 sekund" className={small} onClick={() => adjustRest(-REST_ADJUST_SECONDS)} style={{ background: "var(--gg-surface)", color: "var(--gg-text)" }}>
            −15
          </button>
          <button type="button" aria-label="Wydłuż przerwę o 15 sekund" className={small} onClick={() => adjustRest(REST_ADJUST_SECONDS)} style={{ background: "var(--gg-surface)", color: "var(--gg-text)" }}>
            +15
          </button>
        </>
      )}
      <button type="button" aria-label="Zamknij timer przerwy" className={small} onClick={dismissRest} style={{ background: "transparent", color: "inherit" }}>
        ✕
      </button>
    </div>
  );
}
