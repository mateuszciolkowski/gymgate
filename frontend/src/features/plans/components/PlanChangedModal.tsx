import { Button, Modal } from "@/components/ui";

interface PlanChangedModalProps {
  /** The changed day (or one-day plan); null keeps the window closed. */
  name: string | null;
  onLoadNew: () => void;
  onSaveMine: () => void;
  /** Back to the edit, nothing saved or lost. */
  onClose: () => void;
}

/** Saving a plan day somebody changed since the edit started (ADR 182). */
export function PlanChangedModal({ name, onLoadNew, onSaveMine, onClose }: PlanChangedModalProps) {
  return (
    <Modal isOpen={name !== null} onClose={onClose} title="Plan się zmienił" maxWidth="sm">
      <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>
        „{name}” zmienił w międzyczasie trener albo Ty na innym urządzeniu. Która wersja ma zostać?
      </p>
      <div className="flex flex-col gap-2.5 mt-5">
        <Button fullWidth onClick={onLoadNew}>Wczytaj nową wersję</Button>
        <Button variant="secondary" fullWidth onClick={onSaveMine}>Zapisz moją</Button>
      </div>
    </Modal>
  );
}
