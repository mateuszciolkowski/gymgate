import { useState } from "react";
import { accountRequest } from "@/utils/account";
import { AuthField, AuthFooterLink, AuthLayout, AuthMessage, AuthSubmit } from "./AuthLayout";

export function ForgotPasswordScreen({ onBackToLogin }: { onBackToLogin: () => void }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await accountRequest("/forgot-password", "POST", { email });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się wysłać linku");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout subtitle="Ustaw nowe hasło">
      {sent ? (
        // The same text whether or not the address has an account.
        <AuthMessage>
          Jeśli konto z tym adresem istnieje, wysłaliśmy na niego link do ustawienia nowego hasła.
          Link jest ważny 60 minut. Sprawdź też folder ze spamem.
        </AuthMessage>
      ) : (
        <>
          {error && <AuthMessage error>{error}</AuthMessage>}
          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            <p className="text-[13px] m-0" style={{ color: "var(--gg-text-muted)" }}>
              Podaj adres e-mail swojego konta. Wyślemy na niego link do ustawienia nowego hasła.
            </p>
            <AuthField
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
              placeholder="twoj@email.com"
            />
            <AuthSubmit disabled={loading}>{loading ? "Wysyłanie..." : "Wyślij link"}</AuthSubmit>
          </form>
        </>
      )}
      <AuthFooterLink onClick={onBackToLogin}>Wróć do logowania</AuthFooterLink>
    </AuthLayout>
  );
}
