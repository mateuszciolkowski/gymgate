import { useMemo, useState } from "react";
import { Modal } from "@/components/ui";
import { liftedFact, type liftedTotals } from "@/utils/liftedKg";
import type { WeightUnit } from "@/utils/weightUnit";
import { LiftedPicture } from "./LiftedPicture";
import { ThingPicture } from "./ThingPicture";

/** "Ciekawostka" on Start: every few days one comparison of the lifted kilograms; a tap shows the numbers (ADR 120). */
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
        <ThingPicture thing={fact.thing} width={72} className="shrink-0" />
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
