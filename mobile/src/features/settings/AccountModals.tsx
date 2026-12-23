import { phoneError } from "@/domain/phone";
import { useState, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { SessionUser } from "@/api/contract";
import { authErrorMessage, SERVER_TEXT } from "@/features/auth/messages";
import { PASSWORD_PLACEHOLDER } from "@/domain/newPassword";
import { emailError, newPasswordFieldError, PASSWORD_MISMATCH, SHORT_FIRST_NAME, SHORT_LAST_NAME } from "@/features/auth/validation";
import type { Session } from "@/session";
import { fonts, useTheme } from "@/theme";
import { Button, FormField, Modal, PasswordField, TextField, useFormDirty } from "@/ui";

export const PASSWORD_CHANGED_TEXT = "Hasło zostało zmienione. Pozostałe urządzenia zostały wylogowane.";
export const PROFILE_SAVED_TEXT = "Zapisano zmiany.";
export const emailChangeSentText = (email: string): string =>
  `Wysłaliśmy link potwierdzający na adres ${email}. Adres zmieni się po jego otwarciu (link jest ważny 24 godziny).`;

interface FormProps {
  title: string;
  subtitle?: string;
  submitLabel: string;
  testID: string;
  /** First problem of the form, or nothing. */
  validate: () => string | undefined;
  run: () => Promise<unknown>;
  /** Shown instead of the form after success. */
  doneText: string;
  onClose: () => void;
  /** Something typed: a tap outside asks before closing (#291). */
  dirty: boolean;
  /** The question about unsaved input offers "Zapisz i wyjdź"; not for a password or an e-mail change. */
  saveOnLeave?: boolean;
  children: (busy: boolean) => ReactNode;
}

/**
 * Dialog of an online-only account action: these calls go straight to the server (never through the outbox). The
 * server's own error text is shown as is; a wrong password (403) keeps the dialog open and the session untouched.
 */
function AccountForm({ title, subtitle, submitLabel, testID, validate, run, doneText, onClose, dirty, saveOnLeave, children }: FormProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (leave = false) => {
    const invalid = validate();
    if (invalid) return setError(invalid);
    setBusy(true);
    setError("");
    try {
      await run();
    } catch (e) {
      setError(authErrorMessage(e, SERVER_TEXT));
      return setBusy(false);
    }
    setBusy(false);
    if (leave) onClose();
    else setDone(true);
  };

  return (
    <Modal scroll isOpen onClose={() => !busy && onClose()} dirty={dirty && !done} onSave={saveOnLeave ? () => void submit(true) : undefined} title={title} subtitle={subtitle}>
      {done ? (
        <View style={styles.form}>
          <Text testID={`${testID}-done`} style={[styles.text, { color: c.textSub }]}>
            {doneText}
          </Text>
          <Button variant="secondary" onPress={onClose} testID={`${testID}-close`}>
            Zamknij
          </Button>
        </View>
      ) : (
        <View>
          {children(busy)}
          {error ? (
            <Text accessibilityRole="alert" testID={`${testID}-error`} style={[styles.error, { color: c.error }]}>
              {error}
            </Text>
          ) : null}
          <View style={styles.buttons}>
            <Button variant="secondary" onPress={onClose} disabled={busy} testID={`${testID}-cancel`} style={styles.flex}>
              Anuluj
            </Button>
            <Button onPress={() => void submit()} loading={busy} disabled={!dirty} loadingText="Zapisywanie..." testID={`${testID}-submit`} style={styles.flex}>
              {submitLabel}
            </Button>
          </View>
        </View>
      )}
    </Modal>
  );
}

type Close = { onClose: () => void };

export function EditProfileModal({ user, session, onClose }: Close & { user: SessionUser; session: Pick<Session, "updateProfile"> }) {
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [phone, setPhone] = useState(user.phone ?? "");
  return (
    <AccountForm
      title="Profil"
      submitLabel="Zapisz profil"
      testID="profile"
      doneText={PROFILE_SAVED_TEXT}
      saveOnLeave
      validate={() => (firstName.trim().length < 2 ? SHORT_FIRST_NAME : lastName.trim().length === 1 ? SHORT_LAST_NAME : (phoneError(phone, user.phone) ?? undefined))}
      dirty={useFormDirty({ firstName: user.firstName, lastName: user.lastName, phone: user.phone }, { firstName, lastName, phone }).isDirty}
      run={() => session.updateProfile({ firstName: firstName.trim(), lastName: lastName.trim(), phone: phone.trim() || null })}
      onClose={onClose}
    >
      {(busy) => (
        <>
          <FormField label="Imię">
            <TextField testID="profile-firstName" accessibilityLabel="Imię" value={firstName} onChangeText={setFirstName} editable={!busy} maxLength={100} autoComplete="given-name" />
          </FormField>
          <FormField label="Nazwisko" optional>
            <TextField testID="profile-lastName" accessibilityLabel="Nazwisko" value={lastName} onChangeText={setLastName} editable={!busy} maxLength={100} autoComplete="family-name" />
          </FormField>
          <FormField label="Telefon" optional>
            <TextField testID="profile-phone" accessibilityLabel="Telefon" value={phone} onChangeText={setPhone} editable={!busy} maxLength={30} placeholder="+48 123 456 789" keyboardType="phone-pad" autoComplete="tel" />
          </FormField>
        </>
      )}
    </AccountForm>
  );
}

export function ChangePasswordModal({ session, onClose }: Close & { session: Pick<Session, "changePassword"> }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  return (
    <AccountForm
      title="Zmiana hasła"
      subtitle="Pozostałe urządzenia zostaną wylogowane"
      submitLabel="Zmień hasło"
      testID="password"
      validate={() => (!current ? "Wpisz obecne hasło." : (newPasswordFieldError(next) ?? (next !== confirm ? PASSWORD_MISMATCH : undefined)))}
      run={() => session.changePassword(current, next)}
      dirty={useFormDirty({}, { current, next, confirm }).isDirty}
      doneText={PASSWORD_CHANGED_TEXT}
      onClose={onClose}
    >
      {(busy) => (
        <>
          <FormField label="Obecne hasło">
            <PasswordField testID="password-current" accessibilityLabel="Obecne hasło" value={current} onChangeText={setCurrent} editable={!busy} placeholder="••••••••" autoComplete="current-password" textContentType="password" />
          </FormField>
          <FormField label="Nowe hasło">
            <PasswordField testID="password-new" accessibilityLabel="Nowe hasło" value={next} onChangeText={setNext} editable={!busy} placeholder={PASSWORD_PLACEHOLDER} autoComplete="new-password" textContentType="newPassword" />
          </FormField>
          <FormField label="Powtórz nowe hasło">
            <PasswordField testID="password-confirm" accessibilityLabel="Powtórz nowe hasło" value={confirm} onChangeText={setConfirm} editable={!busy} placeholder="Powtórz hasło" autoComplete="new-password" textContentType="newPassword" />
          </FormField>
        </>
      )}
    </AccountForm>
  );
}

export function ChangeEmailModal({ session, onClose }: Close & { session: Pick<Session, "changeEmail"> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  return (
    <AccountForm
      title="Zmiana adresu e-mail"
      subtitle="Wyślemy link potwierdzający na nowy adres"
      submitLabel="Zmień adres e-mail"
      testID="email"
      validate={() => emailError(email) ?? (!password ? "Wpisz hasło, aby potwierdzić." : undefined)}
      run={() => session.changeEmail(password, email.trim())}
      dirty={useFormDirty({}, { email, password }).isDirty}
      doneText={emailChangeSentText(email.trim())}
      onClose={onClose}
    >
      {(busy) => (
        <>
          <FormField label="Nowy adres e-mail">
            <TextField testID="email-new" accessibilityLabel="Nowy adres e-mail" value={email} onChangeText={setEmail} editable={!busy} placeholder="twoj@email.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" />
          </FormField>
          <FormField label="Hasło">
            <PasswordField testID="email-password" accessibilityLabel="Hasło" value={password} onChangeText={setPassword} editable={!busy} placeholder="••••••••" autoComplete="current-password" textContentType="password" />
          </FormField>
        </>
      )}
    </AccountForm>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  text: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
  error: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 18, marginBottom: 16 },
  buttons: { flexDirection: "row", gap: 10 },
  flex: { flex: 1 },
});
