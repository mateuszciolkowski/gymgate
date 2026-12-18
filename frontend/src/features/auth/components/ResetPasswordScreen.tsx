import { useState } from "react";
import {
  accountRequest,
  clearEmailLinkToken,
  INVALID_LINK_MESSAGE,
  readEmailLinkToken,
} from "@/utils/account";
import { MIN_PASSWORD_LENGTH, newPasswordError, PASSWORD_PLACEHOLDER } from "@/utils/newPassword";
import { AuthField, AuthFooterLink, AuthLayout, AuthMessage, AuthSubmit } from "./AuthLayout";

/** Public page behind the e-mailed link `/reset-password?token=...`. */
export function ResetPasswordScreen() {
  const [token] = useState(readEmailLinkToken);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(token ? "" : INVALID_LINK_MESSAGE);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Hasła nie są identyczne");
      return;
    }
    const weak = newPasswordError(password);
    if (weak) {
      setError(weak);
      return;
    }

    setLoading(true);
    try {
      await accountRequest("/reset-password", "POST", { token, password });
      // The token is used up; keep it out of the address bar and the history.
      clearEmailLinkToken();
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się zmienić hasła");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout subtitle="Ustaw nowe hasło">
      {done ? (
        <>
          <AuthMessage>
            Hasło zostało zmienione. Zaloguj się nowym hasłem. Na wszystkich urządzeniach
            trzeba zalogować się ponownie.
          </AuthMessage>
          <AuthFooterLink href="/">Przejdź do logowania</AuthFooterLink>
        </>
      ) : (
        <>
          {error && <AuthMessage error>{error}</AuthMessage>}
          {token && (
            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              <AuthField
                label="Nowe hasło"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={MIN_PASSWORD_LENGTH}
                disabled={loading}
                placeholder={PASSWORD_PLACEHOLDER}
              />
              <AuthField
                label="Powtórz hasło"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={MIN_PASSWORD_LENGTH}
                disabled={loading}
                placeholder="Powtórz hasło"
              />
              <AuthSubmit disabled={loading}>{loading ? "Zapisywanie..." : "Ustaw hasło"}</AuthSubmit>
            </form>
          )}
          <AuthFooterLink href="/">Wróć do aplikacji</AuthFooterLink>
        </>
      )}
    </AuthLayout>
  );
}
