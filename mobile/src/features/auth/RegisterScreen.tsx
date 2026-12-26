import { useState } from "react";
import { View } from "react-native";
import { TERMS_VERSION } from "@/api/config";
import { AuthField, AuthLayout, ErrorBanner, SubmitButton, SwitchFooter, TermsCheckbox } from "./AuthParts";
import { PASSWORD_PLACEHOLDER } from "@/domain/newPassword";
import { TERMS_REQUIRED, validateRegister, type RegisterField } from "./validation";

export interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  /** Version of the terms accepted with the checkbox. */
  termsVersion: string;
}

export interface RegisterScreenProps {
  /** Resolves on success; rejects with an Error whose message is shown above the form. Wired by the session layer. */
  onSubmit: (data: RegisterData) => Promise<void>;
  onSwitchToLogin: () => void;
}

export function RegisterScreen({ onSubmit, onSwitchToLogin }: RegisterScreenProps) {
  const [v, setV] = useState({ firstName: "", email: "", password: "" });
  const [errors, setErrors] = useState<Partial<Record<RegisterField, string>>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [termsError, setTermsError] = useState<string>();
  const set =(key: RegisterField) => (text: string) => setV((prev) => ({ ...prev, [key]: text }));

  const submit = async () => {
    setError("");
    const invalid = validateRegister(v);
    setErrors(invalid);
    if (Object.keys(invalid).length > 0) return;
    setTermsError(accepted ? undefined : TERMS_REQUIRED);
    if (!accepted) return;
    setLoading(true);
    try {
      await onSubmit({
        email: v.email.trim(),
        password: v.password,
        firstName: v.firstName.trim(),
        termsVersion: TERMS_VERSION,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się założyć konta");
      setLoading(false);
    }
  };

  return (
    <AuthLayout subtitle="Załóż konto" logoGap={28}>
      {error ? <ErrorBanner message={error} /> : null}
      <View style={{ gap: 12 }}>
        <AuthField label="Imię" testID="register-firstName" value={v.firstName} onChangeText={set("firstName")} error={errors.firstName} editable={!loading} placeholder="Jan" autoComplete="given-name" />
        <AuthField label="E-mail" testID="register-email" value={v.email} onChangeText={set("email")} error={errors.email} editable={!loading} placeholder="twoj@email.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" />
        <AuthField label="Hasło" testID="register-password" value={v.password} onChangeText={set("password")} error={errors.password} editable={!loading} placeholder={PASSWORD_PLACEHOLDER} secureTextEntry autoComplete="new-password" onSubmitEditing={() => void submit()} />
        <TermsCheckbox
          checked={accepted}
          disabled={loading}
          error={termsError}
          onChange={(next) => {
            setAccepted(next);
            setTermsError(undefined);
          }}
        />
        <SubmitButton testID="register-submit" label={loading ? "Tworzenie konta…" : "Zarejestruj się"} loading={loading} onPress={() => void submit()} />
      </View>
      <SwitchFooter testID="register-to-login" text="Masz już konto?" link="Zaloguj się" onPress={onSwitchToLogin} />
    </AuthLayout>
  );
}
