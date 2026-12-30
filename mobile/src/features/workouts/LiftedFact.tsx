import { useMemo, useState } from "react";
import { liftedFact, type liftedTotals } from "@/domain/liftedKg";
import type { WeightUnit } from "@/domain/weightUnit";
import { LiftedPicture, Modal, ThingPicture } from "@/ui";
import { StartTile } from "@/ui/StartTile";

/** "Ciekawostka" on Start: every few days one comparison of the lifted kilograms; a tap shows the numbers and the time they are from (ADR 120, 152, PWA LiftedFact). */
export function LiftedFact({ workouts, unit }: { workouts: Parameters<typeof liftedTotals>[0]; unit: WeightUnit }) {
  const [open, setOpen] = useState(false);
  const fact = useMemo(() => liftedFact(workouts, new Date()), [workouts]);
  if (!fact) return null;
  return (
    <>
      <StartTile testID="lifted-fact" label="Ciekawostka" text={fact.text} picture={<ThingPicture thing={fact.thing} width={48} />} onPress={() => setOpen(true)} />
      <Modal isOpen={open} onClose={() => setOpen(false)} title="Podniesione kilogramy" subtitle={fact.period} maxWidth="sm">
        <LiftedPicture kg={fact.kg} unit={unit} thing={fact.thing} />
      </Modal>
    </>
  );
}
