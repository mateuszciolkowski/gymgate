import { phoneError } from "@/utils/phone";
import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import { Button, ConfirmModal, FormField, Modal, PasswordField, ScreenHeader, TextField } from "@/components/ui";
import { useFormDirty } from "@/hooks/useFormDirty";
import { SettingsRow, SettingsSection } from "./SettingsRow";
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

/** One request at a time per form: loading flag, error text, success note. */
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

type FormProps = { isOnline: boolean; onClose: () => void };

function ProfileForm({ isOnline, onClose }: FormProps) {
  const { user, refreshUser } = useAuth();
  const [firstName, setFirstName] = useState(user?.firstName ?? "");
  const [lastName, setLastName] = useState(user?.lastName ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const profile = useAction();
  const save = (e?: FormEvent): Promise<boolean> => {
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
  // Compared with the saved profile, so after a save (the user is refreshed) the form is clean again.
  const { isDirty } = useFormDirty({ firstName: user?.firstName, lastName: user?.lastName, phone: user?.phone }, { firstName, lastName, phone }, () => save());
  return (
    <Modal isOpen onClose={onClose} title="Profil" maxWidth="sm" dirty={isDirty} onSave={() => void save().then((saved) => saved && onClose())}>
      <form onSubmit={(e) => void save(e)}>
        <Field label="Imię" value={firstName} onChange={(e) => setFirstName(e.target.value)} required minLength={2} maxLength={100} />
        <Field label="Nazwisko" optional value={lastName} onChange={(e) => setLastName(e.target.value)} minLength={2} maxLength={100} />
        <Field label="Telefon" optional type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
        <Button type="submit" fullWidth disabled={!isOnline || !isDirty} loading={profile.loading}>Zapisz profil</Button>
        <Result {...profile} />
      </form>
    </Modal>
  );
}

function PasswordForm({ isOnline, onClose }: FormProps) {
  const { changePassword } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const password = useAction();
  const { isDirty } = useFormDirty({}, { currentPassword, newPassword, repeatPassword });
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (newPassword !== repeatPassword) return password.fail("Hasła nie są identyczne");
    const weak = newPasswordError(newPassword);
    if (weak) return password.fail(weak);
    void password.run(async () => {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setRepeatPassword("");
      return "Hasło zmienione. Na innych urządzeniach zaloguj się ponownie.";
    });
  };
  return (
    <Modal isOpen onClose={onClose} title="Zmiana hasła" maxWidth="sm" dirty={isDirty}>
      <form onSubmit={save}>
        <Field label="Obecne hasło" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
        <Field label="Nowe hasło" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={MIN_PASSWORD_LENGTH} placeholder={PASSWORD_PLACEHOLDER} />
        <Field label="Powtórz nowe hasło" type="password" autoComplete="new-password" value={repeatPassword} onChange={(e) => setRepeatPassword(e.target.value)} required minLength={MIN_PASSWORD_LENGTH} />
        <Button type="submit" fullWidth disabled={!isOnline || !isDirty} loading={password.loading}>Zmień hasło</Button>
        <Result {...password} />
      </form>
    </Modal>
  );
}

function EmailForm({ isOnline, onClose }: FormProps) {
  const { refreshUser } = useAuth();
  const [emailPassword, setEmailPassword] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const email = useAction();
  const { isDirty } = useFormDirty({}, { emailPassword, newEmail });
  const save = (e: FormEvent) => {
    e.preventDefault();
    void email.run(async () => {
      const address = newEmail.trim();
      await accountRequest("/change-email", "POST", { password: emailPassword, newEmail: address });
      await refreshUser();
      setEmailPassword("");
      setNewEmail("");
      return `Wysłaliśmy link na ${address}. Otwórz go w ciągu 24 godzin, a adres się zmieni.`;
    });
  };
  return (
    <Modal isOpen onClose={onClose} title="Zmiana adresu e-mail" maxWidth="sm" dirty={isDirty}>
      <form onSubmit={save}>
        <Field label="Nowy adres e-mail" type="email" autoComplete="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required />
        <Field label="Hasło" type="password" autoComplete="current-password" value={emailPassword} onChange={(e) => setEmailPassword(e.target.value)} required />
        <Button type="submit" fullWidth disabled={!isOnline || !isDirty} loading={email.loading}>Zmień adres e-mail</Button>
        <Result {...email} />
      </form>
    </Modal>
  );
}

function DeleteForm({ isOnline, onClose }: FormProps) {
  const { deleteAccount } = useAuth();
  const [password, setPassword] = useState("");
  const [asked, setAsked] = useState(false);
  const removal = useAction();
  return (
    <>
      <Modal isOpen onClose={onClose} title="Usuń konto" maxWidth="sm">
        <form onSubmit={(e) => { e.preventDefault(); setAsked(true); }}>
          <p className="text-[13px] m-0 mb-3" style={{ color: "var(--gg-error)" }}>
            Usuniemy na zawsze Twój profil, treningi, własne ćwiczenia, plany i statystyki. Tego nie da się cofnąć.
          </p>
          <Field label="Hasło" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <Button type="submit" variant="danger" fullWidth disabled={!isOnline} loading={removal.loading}>Usuń konto</Button>
          <Result {...removal} />
        </form>
      </Modal>
      <ConfirmModal
        title="Usunąć konto?"
        message={asked ? "Wszystkie Twoje dane znikną na zawsze. Tego nie da się cofnąć." : null}
        confirmLabel="Usuń konto"
        onConfirm={() => {
          setAsked(false);
          void removal.run(async () => {
            await deleteAccount(password);
            return "";
          });
        }}
        onClose={() => setAsked(false)}
      />
    </>
  );
}

const FORMS = { profile: ProfileForm, password: PasswordForm, email: EmailForm, delete: DeleteForm };

const icon = (d: ReactNode) => <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;

/** One row per matter, each form in a window of its own, as in the app. */
export function AccountScreen({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const { isOnline } = useData();
  const [open, setOpen] = useState<keyof typeof FORMS | null>(null);
  const exportData = useAction();
  const Form = open && FORMS[open];

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      <ScreenHeader title="Konto" label="Ustawienia" subtitle={user?.email} onBack={onBack} />

      {!isOnline && (
        <p
          role="status"
          className="rounded-xl text-[13px] mb-4"
          style={{ padding: "12px 14px", background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)", color: "var(--gg-text)" }}
        >
          Brak internetu. Konto zmienisz po połączeniu.
        </p>
      )}

      <div className="flex flex-col gap-3">
        <SettingsSection>
          <SettingsRow icon={icon(<><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/></>)} label="Profil" desc="Imię, nazwisko, telefon" onClick={() => setOpen("profile")} />
          <SettingsRow icon={icon(<><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/></>)} label="Zmiana hasła" desc="Wyloguje pozostałe urządzenia" onClick={() => setOpen("password")} />
          <SettingsRow icon={icon(<><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></>)} label="Zmiana adresu e-mail" desc="Potwierdzisz go linkiem z wiadomości" onClick={() => setOpen("email")} />
          <SettingsRow
            icon={icon(<><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 21h16"/></>)}
            label="Pobierz moje dane"
            desc="Wszystko z konta w jednym pliku"
            onClick={() => {
              if (!isOnline || exportData.loading) return;
              void exportData.run(async () => {
                await downloadAccountExport();
                return "Pobrano plik z danymi.";
              });
            }}
          />
        </SettingsSection>
        <Result {...exportData} />
        <SettingsSection>
          <SettingsRow danger icon={icon(<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/>)} label="Usuń konto" desc="Na zawsze, razem z treningami" onClick={() => setOpen("delete")} />
        </SettingsSection>
        <p className="m-0 mt-2 flex justify-center gap-5 text-[13px] font-semibold">
          <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" className="hit-44" style={{ color: "var(--gg-text-sub)" }}>Regulamin</a>
          <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer" className="hit-44" style={{ color: "var(--gg-text-sub)" }}>Polityka prywatności</a>
        </p>
      </div>

      {Form && <Form isOnline={isOnline} onClose={() => setOpen(null)} />}
    </div>
  );
}
