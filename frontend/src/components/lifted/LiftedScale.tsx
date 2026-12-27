import { useEffect, useState } from "react";
import { bigWeight, weigh, weighable } from "@/utils/liftedKg";
import { THING_SHAPES } from "@/utils/thingShapes";
import type { WeightUnit } from "@/utils/weightUnit";

const Shape = ({ id, width }: { id: keyof typeof THING_SHAPES; width: number }) => (
  <svg viewBox="0 0 64 48" width={width} height={width * 0.75} fill="currentColor" fillRule="evenodd" aria-hidden="true">
    <path d={THING_SHAPES[id]} />
  </svg>
);

const Barbell = () => (
  <svg viewBox="0 0 64 48" width={64} height={48} fill="currentColor" aria-hidden="true">
    <rect x="1" y="22" width="62" height="4" rx="2" />
    <rect x="8" y="14" width="5" height="20" rx="2" />
    <rect x="14.500" y="7" width="7" height="34" rx="2.500" />
    <rect x="42.500" y="7" width="7" height="34" rx="2.500" />
    <rect x="51" y="14" width="5" height="20" rx="2" />
  </svg>
);

/** Degrees of the beam and how far its ends move at full tilt (half of its 176 px). */
const MAX_ANGLE = 13;
const MOVE = "transform 600ms cubic-bezier(0.22, 1, 0.36, 1)";

/** Scale with the lifted kilograms on one pan and a thing on the other (#598, ADR 119). A tap below puts another thing on it. */
export function LiftedScale({ kg, unit }: { kg: number; unit: WeightUnit }) {
  const [picked, setPicked] = useState<string>();
  const [level, setLevel] = useState(true);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setLevel(false));
    return () => cancelAnimationFrame(frame);
  }, []);
  const { thing, count, tilt, text } = weigh(kg, unit, picked);
  const angle = level ? 0 : -tilt * MAX_ANGLE;
  const drop = Math.sin((angle * Math.PI) / 180) * 88;
  const pan = (down: number, color: string, drawing: React.ReactNode, label: string) => (
    <div className="w-[128px] flex flex-col items-center" style={{ transform: `translateY(${down}px)`, transition: MOVE }}>
      <div style={{ color }}>{drawing}</div>
      <div className="w-[92px] h-1.5 rounded-full mt-1" style={{ background: "var(--gg-text-muted)" }} />
      <div className="text-[13px] font-bold num-tabular mt-1.5 whitespace-nowrap" style={{ color: "var(--gg-text)" }}>{label}</div>
    </div>
  );
  return (
    <div data-testid="lifted-scale">
      <p className="font-barlow font-extrabold text-[20px] leading-tight text-center m-0" style={{ color: "var(--gg-text)" }} aria-live="polite">
        {text}
      </p>
      <div className="relative mx-auto mt-6 h-[136px] w-[264px]" aria-hidden="true">
        <div className="absolute inset-x-0 top-0 flex justify-between">
          {pan(-drop, "var(--gg-a1)", <Barbell />, bigWeight(kg, unit))}
          {pan(drop, "var(--gg-text-sub)", <Shape id={thing.id} width={64} />, `${count > 1 ? `${count} × ` : ""}${bigWeight(thing.kg, unit)}`)}
        </div>
        <div className="absolute left-[44px] top-[96px] w-[176px] h-1.5 rounded-full" style={{ background: "var(--gg-text-muted)", transform: `rotate(${angle}deg)`, transition: MOVE }} />
        <svg className="absolute left-[116px] top-[99px]" width="32" height="37" viewBox="0 0 32 37" fill="var(--gg-text-muted)"><path d="M16 0 24 33H32V37H0V33H8Z" /></svg>
      </div>
      <div className="flex justify-center gap-1.5 mt-5" role="group" aria-label="Co położyć na wadze">
        {weighable(kg).map((t) => {
          const on = t.id === thing.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={on}
              aria-label={t.one}
              onClick={() => setPicked(t.id)}
              className="flex-1 max-w-[52px] h-11 rounded-xl flex items-center justify-center cursor-pointer"
              style={{ background: on ? "var(--gg-tag-bg)" : "var(--gg-surface2)", border: `1px solid ${on ? "var(--gg-a1)" : "transparent"}`, color: on ? "var(--gg-a2)" : "var(--gg-text-sub)" }}
            >
              <Shape id={t.id} width={30} />
            </button>
          );
        })}
      </div>
      <p className="text-[12px] text-center mt-3 mb-0" style={{ color: "var(--gg-text-muted)" }}>
        Ciężar × powtórzenia. Wagi rzeczy są przybliżone.
      </p>
    </div>
  );
}
