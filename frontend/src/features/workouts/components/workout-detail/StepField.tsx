import { useEffect, useRef, type ReactNode } from "react";
import { formatNumber } from "@/utils/numberFormat";

const HOLD_DELAY_MS = 400;
const REPEAT_MS = 100;
/** A hold never runs on by itself: at most 3 s of repeats, then the finger has to press again. */
const MAX_REPEATS = 30;

/**
 * A tap fires once; holding fires again every 100 ms after 400 ms (#207). The release is listened for on the whole
 * window as well, so a lost pointerup (iOS, a scroll, a re-render under the finger) cannot leave it running.
 */
function HoldButton({ label, text, onFire }: { label: string; text: string; onFire: () => void }) {
  const timer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const stop = () => {
    window.clearTimeout(timer.current);
    window.clearInterval(timer.current);
    timer.current = undefined;
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
    window.removeEventListener("blur", stop);
  };
  useEffect(() => stop, []);
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={() => {
        stop();
        held.current = false;
        window.addEventListener("pointerup", stop);
        window.addEventListener("pointercancel", stop);
        window.addEventListener("blur", stop);
        timer.current = window.setTimeout(() => {
          held.current = true;
          onFire();
          let repeats = 0;
          timer.current = window.setInterval(() => {
            if (++repeats > MAX_REPEATS) stop();
            else onFire();
          }, REPEAT_MS);
        }, HOLD_DELAY_MS);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (held.current) held.current = false;
        else onFire();
      }}
      className="w-11 shrink-0 p-0 border-none cursor-pointer select-none font-barlow font-bold text-[13px] num-tabular"
      style={{ background: "var(--gg-surface3)", color: "var(--gg-text)", touchAction: "manipulation", WebkitTouchCallout: "none" }}
    >
      {text}
    </button>
  );
}

interface StepFieldProps {
  /** "ciężar" or "powtórzenia", for the screen-reader label. */
  what: string;
  step: number;
  unit?: string;
  onStep: (delta: number) => void;
  /** The input between the buttons. */
  children: ReactNode;
}

/** A set field with − and + on its sides (ADR 080): the weight step comes from the settings, reps step by 1 (#207). */
export function StepField({ what, step, unit = "", onStep, children }: StepFieldProps) {
  const n = formatNumber(step);
  return (
    <div className="gg-input flex h-[52px] rounded-xl overflow-hidden" style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border-med)" }}>
      <HoldButton label={`Zmniejsz ${what} o ${n}${unit}`} text={`−${n}`} onFire={() => onStep(-step)} />
      {children}
      <HoldButton label={`Zwiększ ${what} o ${n}${unit}`} text={`+${n}`} onFire={() => onStep(step)} />
    </div>
  );
}
