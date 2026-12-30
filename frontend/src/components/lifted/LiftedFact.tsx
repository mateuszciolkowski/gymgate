import { useMemo, useState } from "react";
import { Modal } from "@/components/ui";
import { liftedFact, type liftedTotals } from "@/utils/liftedKg";
import type { WeightUnit } from "@/utils/weightUnit";
import { StartTile } from "@/features/workouts/components/StartTile";
import { LiftedPicture } from "./LiftedPicture";
import { ThingPicture } from "./ThingPicture";

/** "Ciekawostka" on Start: every few days one comparison of the lifted kilograms; a tap shows the numbers and the time they are from (ADR 120, 152). */
export function LiftedFact({ workouts, unit }: { workouts: Parameters<typeof liftedTotals>[0]; unit: WeightUnit }) {
  const [open, setOpen] = useState(false);
  const fact = useMemo(() => liftedFact(workouts, new Date()), [workouts]);
  if (!fact) return null;
  return (
    <>
      <StartTile testId="lifted-fact" label="Ciekawostka" text={fact.text} picture={<ThingPicture thing={fact.thing} width={48} className="shrink-0" />} onClick={() => setOpen(true)} />
      {open && (
        <Modal isOpen onClose={() => setOpen(false)} title="Podniesione kilogramy" subtitle={fact.period} maxWidth="sm">
          <LiftedPicture kg={fact.kg} unit={unit} thing={fact.thing} />
        </Modal>
      )}
    </>
  );
}
