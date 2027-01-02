import { Button, Modal } from "@/components/ui";
import type { Workout } from "@/types";

interface RunningWorkoutDialogProps {
  running: Workout;
  /** Name of the day that was tapped. */
  next: string;
  onBack: () => void;
  onSwitch: () => void;
  onClose: () => void;
}

/** A start tapped while another workout runs (ADR 185): back to it, or finish it and start the other. One without a set is deleted, not saved. */
export function RunningWorkoutDialog({ running, next, onBack, onSwitch, onClose }: RunningWorkoutDialogProps) {
  const name = running.workoutName;
  const empty = running.items.every((i) => i.sets.length === 0);
  return (
    <Modal isOpen onClose={onClose} title={name ? `Trwa trening ${name}` : "Trwa inny trening"} maxWidth="sm">
      {empty && (
        <p className="m-0 mb-4 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>
          Nie ma w nim jeszcze żadnej serii, więc po zakończeniu zniknie.
        </p>
      )}
      <div className="flex flex-col gap-2.5">
        <Button size="md" fullWidth onClick={onBack}>{name ? `Wróć do ${name}` : "Wróć do treningu"}</Button>
        <Button variant="secondary" size="md" fullWidth onClick={onSwitch}>{`Zakończ i zacznij ${next}`}</Button>
      </div>
    </Modal>
  );
}
