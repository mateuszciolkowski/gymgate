import { useState, type ReactNode } from "react";
import { Button, FormField, Modal, PasswordField, TextField } from "@/components/ui";
import { message } from "@/features/coach/coachText";
import { openView } from "@/utils/viewAs";
import { showToast } from "@/utils/toast";
import { adminApi, type AdminUser } from "./adminApi";
import { Row } from "./Row";

/** The server refuses the last step earlier (ADR 110). */
const WAIT_MS = 14 * 24 * 60 * 60 * 1000;
const day = (ms: number) => new Date(ms).toLocaleDateString("pl-PL", { day: "numeric", month: "long" });
const muted = { color: "var(--gg-text-muted)" } as const;

interface FormProps {
  /** Whose account it is. */
  who: string;
  title: string;
  text?: string;
  submit: string;
  danger?: boolean;
  /** Asks for the admin's own password. */
  withPassword?: boolean;
  disabled?: boolean;
  children?: ReactNode;
  onSubmit: (password: string) => Promise<void>;
  onClose: () => void;
}

function ActionForm({ who, title, text, submit, danger, withPassword, disabled, children, onSubmit, onClose }: FormProps) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await onSubmit(password);
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  };
  return (
    <Modal isOpen onClose={onClose} title={title} subtitle={who} maxWidth="sm">
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void run(); }}>
        {text && <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>{text}</p>}
        {children}
        {withPassword && (
          <FormField label="Twoje hasło">
            <PasswordField value={password} autoComplete="current-password" onChange={(e) => setPassword(e.target.value)} />
          </FormField>
        )}
        {error && <p role="alert" className="m-0 text-[13px] font-semibold" style={{ color: "var(--gg-error)" }}>{error}</p>}
        <Button type="submit" variant={danger ? "danger" : "primary"} fullWidth loading={busy} disabled={disabled || (withPassword && !password)}>{submit}</Button>
      </form>
    </Modal>
  );
}

type Action = "name" | "email" | "password" | "logout" | "block" | "erase";

/** "Konto" of one person in the panel (ADR 110). `onChange` gets the fresh person, null once the account is gone. */
export function PersonAccount({ person, onChange }: { person: AdminUser; onChange: (person: AdminUser | null) => void }) {
  const [action, setAction] = useState<Action | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const id = person.userId;
  const open = (a: Action) => {
    setFirstName(person.firstName);
    setLastName(person.lastName);
    setEmail("");
    setAction(a);
  };
  const who = `${person.firstName} ${person.lastName}`.trim();
  const close = () => setAction(null);
  const done = (text: string, next: AdminUser | null = person) => {
    setAction(null);
    onChange(next);
    showToast(text);
  };
  const emailMatches = email.trim().toLowerCase() === person.email.toLowerCase();
  const blockedAt = person.deletionRequestedAt ? new Date(person.deletionRequestedAt).getTime() : null;
  // Read once per opening: the last step does not have to appear by itself at midnight.
  const [now] = useState(() => Date.now());
  const canErase = blockedAt !== null && now - blockedAt >= WAIT_MS;

  const typedEmail = (
    <FormField label={`Wpisz e-mail: ${person.email}`}>
      <TextField type="email" value={email} autoCapitalize="none" autoComplete="off" onChange={(e) => setEmail(e.target.value)} />
    </FormField>
  );

  return (
    <div className="flex flex-col gap-2.5">
      {blockedAt !== null && (
        <div className="gg-card gg-look-card" style={{ padding: "14px 16px" }}>
          <p className="m-0 text-[15px] font-bold" style={{ color: "var(--gg-error)" }}>Konto zablokowane</p>
          <p className="m-0 mt-1 mb-3 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
            {canErase ? "Możesz je przywrócić albo usunąć na zawsze." : `Nikt się na nie nie zaloguje. Dane są całe. Na zawsze usuniesz je od ${day(blockedAt + WAIT_MS)}.`}
          </p>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => void adminApi.restore(id).then(() => done("Konto przywrócone", { ...person, deletionRequestedAt: null }), (e) => showToast(message(e)))}>Przywróć konto</Button>
            {canErase && <Button variant="danger" className="flex-1" onClick={() => open("erase")}>Usuń na zawsze</Button>}
          </div>
        </div>
      )}
      <Row label="Zobacz jak ta osoba" desc="Cała aplikacja jej oczami. Niczego nie zmienisz." onClick={() => void adminApi.view(id).then(() => openView(id), (e) => showToast(message(e)))} />
      {person.isAdmin ? (
        <p className="m-0 mt-2 text-[13px]" style={muted}>To konto administratora. Zmienisz je tylko w jego Ustawieniach.</p>
      ) : (
        <>
          <Row label="Zmień imię i nazwisko" desc={`${person.firstName} ${person.lastName}`} onClick={() => open("name")} />
          <Row label="Zmień e-mail" desc={person.email} onClick={() => open("email")} />
          <Row label="Wyślij link do nowego hasła" desc="Osoba sama ustawi hasło" onClick={() => open("password")} />
          <Row label="Wyloguj wszędzie" desc="Na każdym telefonie i komputerze" onClick={() => open("logout")} />
          {blockedAt === null && (
            <div className="mt-5">
              <Row danger label="Usuń konto" desc="Najpierw 14 dni blokady, którą możesz cofnąć" onClick={() => open("block")} />
            </div>
          )}
        </>
      )}

      {action === "name" && (
        <ActionForm who={who} title="Zmień imię i nazwisko" submit="Zapisz" withPassword disabled={!firstName.trim()} onClose={close}
          onSubmit={async (password) => {
            const names = { firstName: firstName.trim(), lastName: lastName.trim() };
            await adminApi.rename(id, { ...names, password });
            done("Zapisano", { ...person, ...names });
          }}>
          <FormField label="Imię"><TextField value={firstName} maxLength={100} onChange={(e) => setFirstName(e.target.value)} /></FormField>
          <FormField label="Nazwisko"><TextField value={lastName} maxLength={100} onChange={(e) => setLastName(e.target.value)} /></FormField>
        </ActionForm>
      )}
      {action === "email" && (
        <ActionForm who={who} title="Zmień e-mail" text="Na nowy adres wyślemy link. E-mail zmieni się, gdy ta osoba go otworzy." submit="Wyślij link" withPassword disabled={!email.trim()} onClose={close}
          onSubmit={async (password) => {
            await adminApi.emailLink(id, { newEmail: email.trim(), password });
            done("Link wysłany");
          }}>
          <FormField label="Nowy e-mail"><TextField type="email" value={email} autoCapitalize="none" autoComplete="off" onChange={(e) => setEmail(e.target.value)} /></FormField>
        </ActionForm>
      )}
      {action === "password" && (
        <ActionForm who={who} title="Wyślij link do nowego hasła" text={`Link przyjdzie na ${person.email} i będzie ważny godzinę.`} submit="Wyślij link" onClose={close}
          onSubmit={async () => { await adminApi.passwordLink(id); done("Link wysłany"); }} />
      )}
      {action === "logout" && (
        <ActionForm who={who} title="Wyloguj wszędzie" text="Ta osoba będzie musiała zalogować się jeszcze raz." submit="Wyloguj" onClose={close}
          onSubmit={async () => { await adminApi.logout(id); done("Wylogowano"); }} />
      )}
      {action === "block" && (
        <ActionForm danger who={who} title="Usuń konto" text="Teraz tylko zablokujemy konto. Dane zostają, a Ty możesz je przywrócić. Na zawsze usuniesz je najwcześniej za 14 dni. Ta osoba dostanie e-mail." submit="Zablokuj konto" withPassword disabled={!emailMatches} onClose={close}
          onSubmit={async (password) => {
            await adminApi.block(id, { email: email.trim(), password });
            done("Konto zablokowane", { ...person, deletionRequestedAt: new Date().toISOString() });
          }}>
          {typedEmail}
        </ActionForm>
      )}
      {action === "erase" && (
        <ActionForm danger who={who} title="Usuń na zawsze" text="Znikną treningi, plany i wszystkie dane tej osoby. Tego nie da się cofnąć." submit="Usuń na zawsze" withPassword disabled={!emailMatches} onClose={close}
          onSubmit={async (password) => { await adminApi.erase(id, { email: email.trim(), password }); done("Konto usunięte", null); }}>
          {typedEmail}
        </ActionForm>
      )}
    </div>
  );
}
