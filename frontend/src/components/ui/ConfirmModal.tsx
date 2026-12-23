import { Button } from "./Button";
import { Modal } from "./Modal";

interface ConfirmModalProps {
  title: string;
  /** The question; null keeps the dialog closed. */
  message: string | null;
  confirmLabel: string;
  /** Label of the button that keeps the dialog's subject open; "Anuluj" by default. */
  cancelLabel?: string;
  /** "danger" (default) for what cannot be undone. */
  confirmVariant?: "danger" | "primary";
  onConfirm: () => void;
  onClose: () => void;
}

/** Question before a delete that cannot be undone (#201, ADR 023) or another big step, in place of `window.confirm`. */
export function ConfirmModal({ title, message, confirmLabel, cancelLabel = "Anuluj", confirmVariant = "danger", onConfirm, onClose }: ConfirmModalProps) {
  return (
    <Modal isOpen={message !== null} onClose={onClose} title={title} maxWidth="sm">
      <p className="m-0 text-[14px] whitespace-pre-line" style={{ color: "var(--gg-text-sub)" }}>
        {message}
      </p>
      <div className="flex flex-col gap-2.5 mt-5">
        <Button variant={confirmVariant} size="md" fullWidth onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button variant="secondary" size="md" fullWidth onClick={onClose}>
          {cancelLabel}
        </Button>
      </div>
    </Modal>
  );
}
