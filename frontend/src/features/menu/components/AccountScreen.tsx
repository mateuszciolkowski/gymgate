import { phoneError } from "@/utils/phone";
import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import { Button, ConfirmModal, FormField, PasswordField, ScreenHeader, TextField } from "@/components/ui";
import { useFormDirty } from "@/hooks/useFormDirty";
import { PRIVACY_URL, TERMS_URL } from "@/constants";
import { accountRequest, downloadAccountExport } from "@/utils/account";
import { MIN_PASSWORD_LENGTH, newPasswordError, PASSWORD_PLACEHOLDER } from "@/utils/newPassword";

function Field({ label, optional, type, ...input }: { label: string; optional?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  const isEmail = type === "email";
  return (
    <FormField label={label} optional={optional} className="mb-3">
      {type === "password" ? (
        <PasswordField aria-label={label} {...input} />
      ) : (
        <TextField aria-label={label} type={type} {...(isEmail ? { autoCapitalize: "none", spellCheck: false } : {})} {...input} />
      )}
    </FormField>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      className="rounded-2xl p-4 mb-4"
      style={{
        background: "var(--gg-surface)",
        border: "1px solid var(--gg-border)",
        boxShadow: "var(--gg-shadow)",
      }}
    >
      <h2 className="font-barlow font-bold text-[18px] m-0 mb-3" style={{ color: "var(--gg-text)" }}>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** One request at a time per section: loading flag, error text, success note. */
function useAction() {
  const [state, setState] = useState({ loading: false, error: "", notice: "" });
  /** False = failed, the error is shown. */
  const run = async (action: () => Promise<string>): Promise<boolean> => {
    setState({ loading: true, error: "", notice: "" });
    try {
      setState({ loading: false, error: "", notice: await action() });
      return true;
    } catch (err) {
      setState({
        loading: false,
        error: err instanceof Error ? err.message : "Coś poszło nie tak. Spróbuj ponownie.",
        notice: "",
      });
      return false;
    }
  };
  const fail = (error: string) => setState({ loading: false, error, notice: "" });
  return { ...state, run, fail };
}

function Result({ error, notice }: { error: string; notice: string }) {
  if (!error && !notice) return null;
  return (
    <p
      role={error ? "alert" : "status"}
      className="text-[13px] m-0 mt-3 font-medium"
      style={{ color: error ? "var(--gg-error)" : "var(--gg-a2)" }}
    >
      {error || notice}
    </p>
  );
}

export function AccountScreen({ onBack }: { onBack: () => void }) {
  const { user, refreshUser, changePassword, deleteAccount } = useAuth();
  const { isOnline } = useData();

  const [firstName, setFirstName] = useState(user?.firstName ?? "");
  const [lastName, setLastName] = useState(user?.lastName ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const profile = useAction();
  // Compared with the saved profile, so after a save (the user is refreshed) the form is clean again.
  const profileDirty = useFormDirty(
    { firstName: user?.firstName, lastName: user?.lastName, phone: user?.phone },
    { firstName, lastName, phone },
    () => saveProfile(),
  ).isDirty;

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const password = useAction();
  const passwordDirty = useFormDirty({}, { currentPassword, newPassword, repeatPassword }).isDirty;

  const [emailPassword, setEmailPassword] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const email = useAction();
  const emailDirty = useFormDirty({}, { emailPassword, newEmail }).isDirty;

  const exportData = useAction();

  const [deletePassword, setDeletePassword] = useState("");
  const [askDelete, setAskDelete] = useState(false);
  const removal = useAction();

  const saveProfile = (e?: FormEvent): Promise<boolean> => {
    e?.preventDefault();
    const badPhone = phoneError(phone, user?.phone);
    if (badPhone) {
      profile.fail(badPhone);
      return Promise.resolve(false);
    }
    return profile.run(async () => {
      await accountRequest("/me", "PATCH", {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
      });
      await refreshUser();
      return "Zapisano zmiany.";
    });
  };

  const savePassword = (e: FormEvent) => {
    e.preventDefault();
    if (newPassword !== repeatPassword) return password.fail("Hasła nie są identyczne");
    const weak = newPasswordError(newPassword);
    if (weak) return password.fail(weak);
    void password.run(async () => {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setRepeatPassword("");
      return "Hasło zostało zmienione. Pozostałe urządzenia zostały wylogowane.";
    });
  };

  const saveEmail = (e: FormEvent) => {
    e.preventDefault();
    void email.run(async () => {
      const address = newEmail.trim();
      await accountRequest("/change-email", "POST", { password: emailPassword, newEmail: address });
      await refreshUser();
      setEmailPassword("");
      setNewEmail("");
      return `Wysłaliśmy link potwierdzający na adres ${address}. Adres zmieni się po jego otwarciu (link jest ważny 24 godziny).`;
    });
  };

  const removeAccount = (e: FormEvent) => {
    e.preventDefault();
    setAskDelete(true);
  };

  const confirmRemoveAccount = () => {
    setAskDelete(false);
    void removal.run(async () => {
      await deleteAccount(deletePassword);
      return "";
    });
  };

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      <ScreenHeader title="Konto" label="Ustawienia" subtitle={user?.email} onBack={onBack} />

      {!isOnline && (
        <p
          role="status"
          className="rounded-xl text-[13px] mb-4"
          style={{ padding: "12px 14px", background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)", color: "var(--gg-text)" }}
        >
          Jesteś offline. Zmiany na koncie wymagają połączenia z internetem.
        </p>
      )}

      <Section title="Profil">
        <form onSubmit={saveProfile}>
          <Field label="Imię" value={firstName} onChange={(e) => setFirstName(e.target.value)} required minLength={2} maxLength={100} />
          <Field label="Nazwisko" optional value={lastName} onChange={(e) => setLastName(e.target.value)} minLength={2} maxLength={100} />
          <Field label="Telefon" optional type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
          <Button type="submit" fullWidth disabled={!isOnline || !profileDirty} loading={profile.loading}>Zapisz profil</Button>
          <Result {...profile} />
        </form>
      </Section>

      <Section title="Zmiana hasła">
        <form onSubmit={savePassword}>
          <Field label="Obecne hasło" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          <Field label="Nowe hasło" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={MIN_PASSWORD_LENGTH} placeholder={PASSWORD_PLACEHOLDER} />
          <Field label="Powtórz nowe hasło" type="password" autoComplete="new-password" value={repeatPassword} onChange={(e) => setRepeatPassword(e.target.value)} required minLength={MIN_PASSWORD_LENGTH} />
          <Button type="submit" fullWidth disabled={!isOnline || !passwordDirty} loading={password.loading}>Zmień hasło</Button>
          <Result {...password} />
        </form>
      </Section>

      <Section title="Zmiana adresu e-mail">
        <form onSubmit={saveEmail}>
          <Field label="Nowy adres e-mail" type="email" autoComplete="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required />
          <Field label="Hasło" type="password" autoComplete="current-password" value={emailPassword} onChange={(e) => setEmailPassword(e.target.value)} required />
          <Button type="submit" fullWidth disabled={!isOnline || !emailDirty} loading={email.loading}>Zmień adres e-mail</Button>
          <Result {...email} />
        </form>
      </Section>

      <Section title="Twoje dane">
        <p className="text-[13px] m-0 mb-3" style={{ color: "var(--gg-text-muted)" }}>
          Plik JSON ze wszystkimi danymi konta: profil, ćwiczenia, treningi, plany i statystyki.
        </p>
        <Button
          variant="secondary"
          fullWidth
          disabled={!isOnline}
          loading={exportData.loading}
          onClick={() =>
            void exportData.run(async () => {
              await downloadAccountExport();
              return "Plik z danymi został pobrany.";
            })
          }
        >
          Pobierz moje dane
        </Button>
        <Result {...exportData} />
      </Section>

      <Section title="Dokumenty">
        <div className="flex flex-col gap-2 text-[14px] font-bold">
          <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" style={{ color: "var(--gg-a2)" }}>Regulamin</a>
          <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer" style={{ color: "var(--gg-a2)" }}>Polityka prywatności</a>
        </div>
      </Section>

      <Section title="Usuwanie konta">
        <form onSubmit={removeAccount}>
          <p className="text-[13px] m-0 mb-3" style={{ color: "var(--gg-error)" }}>
            Usunięcie konta jest nieodwracalne. Trwale usuniemy wszystkie Twoje dane: profil,
            treningi, własne ćwiczenia, plany i statystyki, także zmiany niezsynchronizowane
            na tym urządzeniu.
          </p>
          <Field label="Hasło" type="password" autoComplete="current-password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} required />
          <Button type="submit" variant="danger" fullWidth disabled={!isOnline} loading={removal.loading}>Usuń konto</Button>
          <Result {...removal} />
        </form>
      </Section>

      <ConfirmModal
        title="Usunąć konto?"
        message={askDelete ? "Na pewno usunąć konto i wszystkie dane? Tej operacji nie można cofnąć." : null}
        confirmLabel="Usuń konto"
        onConfirm={confirmRemoveAccount}
        onClose={() => setAskDelete(false)}
      />
    </div>
  );
}
