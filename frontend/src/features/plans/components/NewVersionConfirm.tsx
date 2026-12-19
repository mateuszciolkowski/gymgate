import { useState } from "react";
import { Button, Modal } from "@/components/ui";

const NEW_VERSION_QUESTION = "Nowa wersja zacznie się bez historii treningów. Poprzednie wersje zostaną w historii.";

interface NewVersionConfirmProps {
  isOpen: boolean;
  /** Creates the version; a rejection keeps the dialog open with its message. */
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
}

/** "Utwórz nową wersję" confirmation (ADR 046); not a danger action, nothing is deleted. */
export function NewVersionConfirm({ isOpen, onConfirm, onClose }: NewVersionConfirmProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się utworzyć nowej wersji");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Utwórz nową wersję" maxWidth="sm">
      <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>{NEW_VERSION_QUESTION}</p>
      {error && (
        <p role="alert" className="m-0 mt-3 text-[13px]" style={{ color: "var(--gg-error)" }}>{error}</p>
      )}
      <div className="flex flex-col gap-2.5 mt-5">
        <Button size="md" fullWidth onClick={() => void confirm()} disabled={busy}>
          {busy ? "Tworzenie…" : "Utwórz nową wersję"}
        </Button>
        <Button variant="secondary" size="md" fullWidth onClick={onClose}>
          Anuluj
        </Button>
      </div>
    </Modal>
  );
}
