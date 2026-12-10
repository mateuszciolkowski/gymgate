import { useState, type FormEvent } from "react";
import { Button, Modal } from "@/components/ui";
import { FEEDBACK_TYPES, MAX_FEEDBACK_LENGTH, QUEUED_FEEDBACK, sendFeedback, type FeedbackType } from "./feedbackApi";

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
  const [sent, setSent] = useState<"sent" | "queued" | null>(null);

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
    <Modal isOpen={isOpen} onClose={close} title="Zgłoś uwagę" subtitle="Błąd, pomysł albo cokolwiek innego" maxWidth="md">
      {sent ? (
        <div className="flex flex-col gap-4">
          <p className="text-[14px]" style={{ color: "var(--gg-text)" }}>
            {sent === "queued" ? QUEUED_FEEDBACK : "Dziękujemy! Zgłoszenie zostało wysłane."}
          </p>
          <Button type="button" variant="secondary" onClick={close} fullWidth>
            Zamknij
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex rounded-lg overflow-hidden p-0.5" style={{ background: "var(--gg-surface2)" }}>
            {FEEDBACK_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={type === t.value}
                onClick={() => setType(t.value)}
                className="flex-1 px-2.5 py-1.5 text-[12px] font-bold border-none cursor-pointer rounded-md transition-all"
                style={{
                  background: type === t.value ? "var(--gg-a1)" : "transparent",
                  color: type === t.value ? "#fff" : "var(--gg-text-muted)",
                  minHeight: 0, // the global 44px touch-target rule would make the switch taller than the app's
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="feedback-message" className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--gg-text-muted)" }}>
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
            <Button type="submit" loading={sending} loadingText="Wysyłanie…" className="flex-1">
              Wyślij
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
