import { useMemo, useState } from "react";
import { Modal } from "@/components/ui";
import { liftedFact, type liftedTotals } from "@/utils/liftedKg";
import { THING_SHAPES } from "@/utils/thingShapes";
import type { WeightUnit } from "@/utils/weightUnit";
import { LiftedPicture } from "./LiftedPicture";

/** "Ciekawostka" on Start: one comparison a day of the lifted kilograms; a tap shows the numbers (ADR 120). */
export function LiftedFact({ workouts, unit }: { workouts: Parameters<typeof liftedTotals>[0]; unit: WeightUnit }) {
  const [open, setOpen] = useState(false);
  const fact = useMemo(() => liftedFact(workouts, new Date()), [workouts]);
  if (!fact) return null;
  return (
    <>
      <button
        type="button"
        data-testid="lifted-fact"
        onClick={() => setOpen(true)}
        className="w-full min-h-14 rounded-2xl px-4 py-3 mb-5 flex items-center gap-3.5 text-left cursor-pointer transition-transform active:scale-[0.99]"
        style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)" }}
      >
        <svg viewBox="0 0 64 48" width="52" height="39" fill="var(--gg-a1)" fillRule="evenodd" aria-hidden="true" className="shrink-0">
          <path d={THING_SHAPES[fact.thing]} />
        </svg>
        <span className="min-w-0 flex-1">
          <span className="block text-[12px]" style={{ color: "var(--gg-text-muted)" }}>Ciekawostka · {fact.period.toLowerCase()}</span>
          <span className="block text-[14px] leading-5 font-semibold" style={{ color: "var(--gg-text)" }}>{fact.text}</span>
        </span>
        <span aria-hidden="true" style={{ color: "var(--gg-text-muted)" }}>›</span>
      </button>
      {open && (
        <Modal isOpen onClose={() => setOpen(false)} title="Podniesione kilogramy" subtitle={fact.period} maxWidth="sm">
          <LiftedPicture kg={fact.kg} unit={unit} thing={fact.thing} />
        </Modal>
      )}
    </>
  );
}
