import { useState } from "react";
import { Modal } from "@/components/ui";
import { bigWeight, type liftedFact } from "@/utils/liftedKg";
import type { WeightUnit } from "@/utils/weightUnit";
import { LiftedPicture } from "./LiftedPicture";
import { ThingPicture } from "./ThingPicture";

/** The lifted kilograms next to some thing, as the card of the day every few days; a tap shows the picture large (ADR 120, 172). */
export function LiftedFact({ fact, unit }: { fact: NonNullable<ReturnType<typeof liftedFact>>; unit: WeightUnit }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" data-testid="lifted-fact" onClick={() => setOpen(true)} className="gg-card gg-look-card w-full p-4 mb-5 flex items-center gap-4 text-left cursor-pointer transition-transform active:scale-[0.99]">
        <span className="flex-1 min-w-0">
          <span className="block text-label font-bold" style={{ color: "var(--gg-text-sub)" }}>{fact.period}</span>
          <span className="block font-barlow font-extrabold text-[28px] leading-tight num-tabular" style={{ color: "var(--gg-a2)" }}>{bigWeight(fact.kg, unit)}</span>
          <span className="block text-[13px] leading-5" style={{ color: "var(--gg-text-muted)" }}>{fact.text}</span>
        </span>
        <ThingPicture thing={fact.thing} width={84} className="shrink-0" />
      </button>
      {open && (
        <Modal isOpen onClose={() => setOpen(false)} title="Podniesione kilogramy" subtitle={fact.period} maxWidth="sm">
          <LiftedPicture kg={fact.kg} unit={unit} thing={fact.thing} />
        </Modal>
      )}
    </>
  );
}
