import { useState, type FormEvent } from "react";
import { Button, Modal } from "@/components/ui";
import { useFormDirty } from "@/hooks/useFormDirty";
import { FEEDBACK_TYPES, MAX_FEEDBACK_LENGTH, LIMITED_FEEDBACK, QUEUED_FEEDBACK, sendFeedback, type FeedbackType } from "./feedbackApi";

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Screen the form was opened from, sent as context. */
  screen: string;
}

/**
 * "Zgłoś uwagę": type + message, sent as a public GitHub issue. Offline the report is queued and sent later (#144);
 * any other failure keeps the text.
 */
export function FeedbackModal({ isOpen, onClose, screen }: FeedbackModalProps) {
  const [type, setType] = useState<FeedbackType>("BUG");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<"sent" | "queued" | "limited" | null>(null);

  // Closed or already sent: nothing left to lose, so the form is not dirty.
  const { isDirty } = useFormDirty({ type: "BUG", message: "" }, isOpen && !sent ? { type, message } : { type: "BUG", message: "" });

  const close = () => {
    if (sent) {
      setMessage("");
      setType("BUG");
      setSent(null);
    }
    setError(null);
    onClose();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 3) {
      setError("Opisz uwagę (co najmniej 3 znaki)");
      return;
    }
    setSending(true);
    setError(null);
    try {
      setSent(await sendFeedback(type, message.trim(), screen));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się wysłać uwagi.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={close} title="Zgłoś uwagę" subtitle="Błąd, pomysł albo cokolwiek innego" maxWidth="md" dirty={isDirty && !sending}>
      {sent ? (
        <div className="flex flex-col gap-4">
          <p className="text-[14px]" style={{ color: "var(--gg-text)" }}>
            {sent === "queued" ? QUEUED_FEEDBACK : sent === "limited" ? LIMITED_FEEDBACK : "Dziękujemy! Zgłoszenie zostało wysłane."}
          </p>
          <Button type="button" variant="secondary" onClick={close} fullWidth>
            Zamknij
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="gg-tabs flex overflow-hidden">
            {FEEDBACK_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={type === t.value}
                onClick={() => setType(t.value)}
                className="gg-tab hit-44 flex-1 px-2.5 py-1.5 text-[12px] font-bold cursor-pointer transition-all"
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="feedback-message" className="text-label font-bold" style={{ color: "var(--gg-text-muted)" }}>
              Treść
            </label>
            <textarea
              id="feedback-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Co działa źle albo co warto dodać?"
              rows={5}
              maxLength={MAX_FEEDBACK_LENGTH}
              className="w-full p-3.5 rounded-xl text-[14px] outline-none transition-colors"
              style={{
                color: "var(--gg-text)",
                background: "var(--gg-surface2)",
                border: "1px solid var(--gg-border-med)",
                resize: "none",
                fontFamily: "inherit",
              }}
            />
          </div>
          <p className="text-[12px]" style={{ color: "var(--gg-text-muted)" }}>
            Zgłoszenie będzie publiczne na GitHubie. Nie wpisuj danych osobowych.
          </p>
          {error && (
            <p role="alert" className="text-[13px]" style={{ color: "var(--gg-error)" }}>
              {error}
            </p>
          )}
          <div className="flex gap-2.5">
            <Button type="button" variant="secondary" onClick={close} disabled={sending} className="flex-1">
              Anuluj
            </Button>
            <Button type="submit" loading={sending} loadingText="Wysyłanie…" disabled={!isDirty} className="flex-1">
              Wyślij
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
