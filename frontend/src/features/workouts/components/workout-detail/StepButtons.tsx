import { useEffect, useRef } from "react";
import { formatNumber } from "@/utils/numberFormat";

const HOLD_DELAY_MS = 400;
const REPEAT_MS = 100;

/** A tap fires once; holding fires again every 100 ms after 400 ms (#207). */
function HoldButton({ label, text, onFire }: { label: string; text: string; onFire: () => void }) {
  const timer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const stop = () => {
    window.clearTimeout(timer.current);
    window.clearInterval(timer.current);
  };
  useEffect(() => stop, []);
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={() => {
        held.current = false;
        timer.current = window.setTimeout(() => {
          held.current = true;
          onFire();
          timer.current = window.setInterval(onFire, REPEAT_MS);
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
      className="hit-44 flex-1 h-8 rounded-lg border-none cursor-pointer select-none font-barlow font-bold text-[14px] num-tabular"
      style={{ background: "var(--gg-surface3)", color: "var(--gg-text-sub)", touchAction: "manipulation", WebkitTouchCallout: "none" }}
    >
      {text}
    </button>
  );
}

interface StepButtonsProps {
  /** "ciężar" or "powtórzenia", for the screen-reader label. */
  what: string;
  step: number;
  unit?: string;
  onStep: (delta: number) => void;
}

/** −/+ under a set field: the weight step comes from the settings, reps step by 1 (#207). */
export function StepButtons({ what, step, unit = "", onStep }: StepButtonsProps) {
  const n = formatNumber(step);
  return (
    <div className="flex gap-1 mt-1">
      <HoldButton label={`Zmniejsz ${what} o ${n}${unit}`} text={`−${n}`} onFire={() => onStep(-step)} />
      <HoldButton label={`Zwiększ ${what} o ${n}${unit}`} text={`+${n}`} onFire={() => onStep(step)} />
    </div>
  );
}
