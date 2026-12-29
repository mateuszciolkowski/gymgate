import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { rollValue } from "@/utils/motion";
import { formatNumber } from "@/utils/numberFormat";

const HOLD_DELAY_MS = 400;
const REPEAT_MS = 100;
/** A hold never runs on by itself: at most 3 s of repeats, then the finger has to press again. */
const MAX_REPEATS = 30;

/**
 * A tap fires once; holding fires again every 100 ms after 400 ms (#207). The release is listened for on the whole
 * window as well, so a lost pointerup (iOS, a scroll, a re-render under the finger) cannot leave it running.
 */
export function HoldButton({ label, text, onFire }: { label: string; text: string; onFire: () => void }) {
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
      className="flex-1 min-w-0 h-11 p-0 rounded-xl border-none cursor-pointer select-none font-barlow font-bold text-[16px] num-tabular"
      style={{ background: "var(--gg-surface2)", color: "var(--gg-text)", touchAction: "manipulation", WebkitTouchCallout: "none" }}
    >
      {text}
    </button>
  );
}

interface StepFieldProps {
  label: string;
  /** Id of the input. */
  htmlFor: string;
  /** The digits go to this field. */
  active: boolean;
  /** "ciężar" or "powtórzenia", for the screen-reader label. */
  what: string;
  step: number;
  unit?: string;
  onStep: (delta: number) => void;
  /** The input. */
  children: ReactNode;
}

/** A big set field with − and + under it (ADR 094): the weight step comes from the settings, reps step by 1 (#207). */
export function StepField({ label, htmlFor, active, what, step, unit = "", onStep, children }: StepFieldProps) {
  const n = formatNumber(step);
  const box = useRef<HTMLDivElement>(null);
  const shown = useRef("");
  // −/+ and a change of the unit (another step) roll the number; typing does not.
  const cue = useRef<{ up: boolean } | null>(null);
  const lastStep = useRef(step);
  useLayoutEffect(() => {
    const input = box.current?.querySelector("input");
    if (!input) return;
    const old = shown.current;
    shown.current = input.value;
    const unitChanged = lastStep.current !== step;
    lastStep.current = step;
    const up = cue.current?.up ?? (unitChanged ? Number(input.value.replace(",", ".")) > Number(old.replace(",", ".")) : null);
    cue.current = null;
    if (up !== null && old !== "" && old !== input.value) rollValue(input, old, up, 150);
  });
  const fire = (delta: number) => {
    cue.current = { up: delta > 0 };
    onStep(delta);
  };
  return (
    <div className="min-w-0 flex flex-col gap-2">
      <label htmlFor={htmlFor} className="block text-[13px] leading-4 font-semibold text-center" style={{ color: "var(--gg-text-sub)" }}>
        {label}
      </label>
      <div
        ref={box}
        className="gg-roll gg-input h-[clamp(52px,7.6dvh,64px)] rounded-2xl overflow-hidden"
        style={{ background: "var(--gg-bg)", border: `2px solid ${active ? "var(--gg-a1)" : "var(--gg-border)"}` }}
      >
        {children}
      </div>
      <div className="flex gap-2">
        <HoldButton label={`Zmniejsz ${what} o ${n}${unit}`} text={`−${n}`} onFire={() => fire(-step)} />
        <HoldButton label={`Zwiększ ${what} o ${n}${unit}`} text={`+${n}`} onFire={() => fire(step)} />
      </div>
    </div>
  );
}
