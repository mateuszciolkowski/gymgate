import { useEffect, useState, type FormEvent } from "react";
import { Button, FormField, Modal, TextField } from "@/components/ui";
import { showToast } from "@/utils/toast";
import { coachApi } from "./coachApi";

const consentText = (coachName: string) =>
  `${coachName} będzie Twoim trenerem. Zobaczy Twoje plany, treningi, ustawienia treningu, wagę i siłownie. Treningów nie może zmieniać, resztę tak. Dostęp do wagi i siłowni wyłączysz w Ustawieniach.`;

/** A coach's code, then the consent question. Nothing is shared before "Zgadzam się" (ADR 074). */
export function CoachInviteDialog({ code: given = "", onClose, onAccepted }: { code?: string; onClose: () => void; onAccepted?: () => void }) {
  const [code, setCode] = useState(given);
  const [coachName, setCoachName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Coś poszło nie tak. Spróbuj ponownie.");
    }
    setBusy(false);
  };
  const check = (value: string) => run(async () => setCoachName((await coachApi.preview(value)).coachName));
  const accept = () =>
    run(async () => {
      await coachApi.accept(code.trim());
      showToast(`Twój trener: ${coachName}`);
      onAccepted?.();
      onClose();
    });

  // Opened from a link: the code is known, so straight to the question.
  useEffect(() => {
    if (given) void check(given);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, for the code the dialog opened with
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (code.trim()) void check(code.trim());
  };
  const problem = error && (
    <p role="alert" className="m-0 mt-3 text-[13px]" style={{ color: "var(--gg-error)" }}>
      {error}
    </p>
  );

  return (
    <Modal isOpen onClose={onClose} title="Trener" maxWidth="sm">
      {coachName ? (
        <>
          <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>
            {consentText(coachName)}
          </p>
          {problem}
          <div className="flex flex-col gap-2.5 mt-5">
            <Button size="md" fullWidth loading={busy} onClick={() => void accept()}>
              Zgadzam się
            </Button>
            <Button variant="secondary" size="md" fullWidth disabled={busy} onClick={onClose}>
              Nie teraz
            </Button>
          </div>
        </>
      ) : (
        <form onSubmit={submit}>
          <FormField label="Kod od trenera">
            <TextField
              aria-label="Kod od trenera"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              disabled={busy}
              maxLength={20}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </FormField>
          {problem}
          <Button type="submit" size="md" fullWidth loading={busy} disabled={!code.trim()} className="mt-5">
            Dalej
          </Button>
        </form>
      )}
    </Modal>
  );
}

const COACH_CODE_KEY = "gymgate_coach_code";
const LINK = /^#trener=([A-Za-z0-9]{1,20})$/;

/**
 * An invitation link (`/#trener=<code>`) opens the question after login. The code is in the fragment, so it never
 * reaches a server log; it waits in this tab until answered, because an expired session leads to the login screen first.
 */
export function CoachInviteLink() {
  const [code, setCode] = useState(() => LINK.exec(window.location.hash)?.[1] ?? sessionStorage.getItem(COACH_CODE_KEY));
  useEffect(() => {
    const read = () => {
      const linked = LINK.exec(window.location.hash)?.[1];
      if (!linked) return;
      sessionStorage.setItem(COACH_CODE_KEY, linked);
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      setCode(linked);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const close = () => {
    sessionStorage.removeItem(COACH_CODE_KEY);
    setCode(null);
  };
  return code ? <CoachInviteDialog key={code} code={code} onClose={close} /> : null;
}
