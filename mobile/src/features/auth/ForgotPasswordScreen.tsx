import { useState } from "react";
import { View } from "react-native";
import { AuthField, AuthLayout, ErrorBanner, InfoBanner, SubmitButton, SwitchFooter } from "./AuthParts";
import { SERVER_TEXT } from "./messages";
import { emailError } from "./validation";

/**
 * Same text whether or not the address has an account (the server answers 200 for both). PWA wording plus one
 * sentence of the app: the link opens in the browser.
 */
export const FORGOT_SENT_TEXT =
  "Jeśli konto z tym adresem istnieje, wysłaliśmy na niego link do ustawienia nowego hasła. Link jest ważny 60 minut. Sprawdź też folder ze spamem. Link otworzy się w przeglądarce.";
export const FORGOT_FAILED_TEXT = SERVER_TEXT;

export interface ForgotPasswordScreenProps {
  /** Resolves when the server accepted the request; rejects with an Error whose message is shown above the form. */
  onSubmit: (email: string) => Promise<void>;
  onBackToLogin: () => void;
}

/** The new password is set on the web page the mailed link opens: the app has no reset form and no deep link. */
export function ForgotPasswordScreen({ onSubmit, onBackToLogin }: ForgotPasswordScreenProps) {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string>();
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError("");
    setSent(false);
    const invalid = emailError(email);
    setFieldError(invalid);
    if (invalid) return;
    setLoading(true);
    try {
      await onSubmit(email.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : FORGOT_FAILED_TEXT);
    }
    setLoading(false);
  };

  return (
    <AuthLayout subtitle="Ustaw nowe hasło" logoGap={32}>
      {error ? <ErrorBanner message={error} /> : null}
      {sent ? <InfoBanner message={FORGOT_SENT_TEXT} /> : null}
      <View style={{ gap: 14 }}>
        <AuthField
          label="Email"
          testID="forgot-email"
          value={email}
          onChangeText={setEmail}
          error={fieldError}
          editable={!loading}
          placeholder="twoj@email.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          onSubmitEditing={() => void submit()}
        />
        <SubmitButton testID="forgot-submit" label={loading ? "Wysyłanie..." : "Wyślij link"} loading={loading} onPress={() => void submit()} />
      </View>
      <SwitchFooter testID="forgot-to-login" text="Pamiętasz hasło?" link="Zaloguj się" onPress={onBackToLogin} />
    </AuthLayout>
  );
}
