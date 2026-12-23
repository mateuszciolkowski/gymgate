import { BrandMark } from "@/components/icons/BrandMark";
import { useState } from "react";
import { AuthField, AuthMessage, AuthSubmit } from "./AuthLayout";

interface LoginScreenProps {
  onLogin: (email: string, password: string) => Promise<void>;
  onSwitchToRegister: () => void;
  onForgotPassword: () => void;
}

export function LoginScreen({ onLogin, onSwitchToRegister, onForgotPassword }: LoginScreenProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await onLogin(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd logowania");
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-5"
      style={{ background: "var(--gg-bg)" }}
    >
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div
            className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-4 text-[var(--gg-on-accent)]"
            style={{ background: "var(--gg-btn-bg)", boxShadow: "0 4px 16px rgba(0,0,0,0.3)" }}
          >
            <BrandMark />
          </div>
          <h1
            className="font-barlow font-extrabold text-[32px] tracking-tight leading-none"
            style={{ color: "var(--gg-text)" }}
          >
            GymGate
          </h1>
          <p className="text-[13px] mt-1.5" style={{ color: "var(--gg-text-muted)" }}>
            Zaloguj się do swojego konta
          </p>
        </div>

        {error && (
          <AuthMessage error>{error}</AuthMessage>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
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
          <AuthField
            label="Hasło"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            disabled={loading}
            placeholder="••••••••"
          />

          <AuthSubmit disabled={loading}>{loading ? "Logowanie..." : "Zaloguj się"}</AuthSubmit>
        </form>

        <p className="text-center text-[13px] mt-4">
          <button
            type="button"
            onClick={onForgotPassword}
            className="font-bold border-none bg-transparent cursor-pointer"
            style={{ color: "var(--gg-a2)" }}
          >
            Nie pamiętasz hasła?
          </button>
        </p>

        <p className="text-center text-[13px] mt-6" style={{ color: "var(--gg-text-muted)" }}>
          Nie masz konta?{" "}
          <button
            onClick={onSwitchToRegister}
            className="font-bold border-none bg-transparent cursor-pointer"
            style={{ color: "var(--gg-a2)" }}
          >
            Zarejestruj się
          </button>
        </p>
      </div>
    </div>
  );
}
