import { Modal, Button } from "@/components/ui";

interface EmptyExercisesModalProps {
  /** Names of the exercises without sets; null/empty keeps it closed. */
  names: string[] | null;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** "Ćwiczenia bez serii" (#202): finishing a workout where only some exercises lack sets. */
export function EmptyExercisesModal({ names, busy = false, onConfirm, onClose }: EmptyExercisesModalProps) {
  return (
    <Modal isOpen={!!names && names.length > 0} onClose={onClose} title="Ćwiczenia bez serii" maxWidth="md">
      <div className="flex flex-col gap-4">
        <p className="text-[14px]" style={{ color: "var(--gg-text-sub)" }}>
          Te ćwiczenia nie mają żadnej serii. Usunąć je z treningu i zakończyć?
        </p>
        <ul data-testid="empty-exercises-list" className="flex flex-col gap-1.5">
          {(names ?? []).map((name, i) => (
            <li
              key={`${i}-${name}`}
              className="px-3.5 py-2.5 rounded-xl text-[14px] font-semibold"
              style={{ color: "var(--gg-text)", background: "var(--gg-surface2)" }}
            >
              {name}
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2.5 pt-3 border-t" style={{ borderColor: "var(--gg-border)" }}>
          <Button variant="primary" size="md" fullWidth loading={busy} loadingText="Zapisywanie..." onClick={onConfirm}>
            Usuń puste i zakończ
          </Button>
          <Button variant="secondary" size="md" fullWidth disabled={busy} onClick={onClose}>
            Wróć do treningu
          </Button>
        </div>
      </div>
    </Modal>
  );
}
