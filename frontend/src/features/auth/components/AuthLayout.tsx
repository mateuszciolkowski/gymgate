import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { PasswordToggle } from "@/components/ui";

// Shared pieces of the forgot-password, reset-password and confirm-email
// screens; same look as LoginScreen and RegisterScreen.

export function AuthLayout({ subtitle, children }: { subtitle: string; children: ReactNode }) {
  return (
    <div
      className="min-h-screen flex items-center justify-center p-5"
      style={{ background: "var(--gg-bg)" }}
    >
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div
            className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-4 text-[var(--gg-on-accent)]"
            style={{ background: "var(--gg-btn-bg)", boxShadow: "0 4px 16px rgba(0,0,0,0.3)" }}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 9H4a2 2 0 000 4h2M18 9h2a2 2 0 010 4h-2M6 9V4h12v5M6 9a6 6 0 0012 0M12 15v4M9 19h6"/>
            </svg>
          </div>
          <h1
            className="font-barlow font-extrabold text-[32px] tracking-tight leading-none"
            style={{ color: "var(--gg-text)" }}
          >
            GymGate
          </h1>
          <p className="text-[13px] mt-1.5" style={{ color: "var(--gg-text-muted)" }}>
            {subtitle}
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Red box for an error, neutral box for a notice. */
export function AuthMessage({ error = false, children }: { error?: boolean; children: ReactNode }) {
  return (
    <div
      role={error ? "alert" : "status"}
      className="rounded-xl text-[13px] mb-4"
      style={
        error
          ? { padding: "12px 14px", background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", color: "var(--gg-error)" }
          : { padding: "12px 14px", background: "var(--gg-surface)", border: "1px solid var(--gg-border-med)", color: "var(--gg-text)" }
      }
    >
      {children}
    </div>
  );
}

/** Labelled auth input (`htmlFor` + `useId`, #204). Password fields get the show/hide eye; e-mail and password turn off capitalisation and spellcheck (#205). */
export function AuthField({ label, ...input }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const isPassword = input.type === "password";
  const noAutoFix = isPassword || input.type === "email";
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-[11px] font-bold"
        style={{ color: "var(--gg-text-muted)" }}
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          {...(noAutoFix ? { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } : {})}
          {...input}
          type={isPassword && shown ? "text" : input.type}
          style={{
            width: "100%",
            padding: "13px 15px",
            paddingRight: isPassword ? 48 : 15,
            borderRadius: 12,
            fontSize: 16,
            color: "var(--gg-text)",
            background: "var(--gg-surface)",
            border: "1px solid var(--gg-border-med)",
            outline: "none",
            fontFamily: "'DM Sans', sans-serif",
            boxSizing: "border-box",
          }}
        />
        {isPassword && <PasswordToggle shown={shown} onToggle={() => setShown((s) => !s)} disabled={input.disabled} />}
      </div>
    </div>
  );
}

export function AuthSubmit({ disabled, children }: { disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={disabled}
      className="w-full font-bold text-[14px] text-[var(--gg-on-accent)] rounded-xl border-none cursor-pointer disabled:opacity-50 mt-2 transition-transform active:scale-[0.98]"
      style={{ padding: "14px", background: "var(--gg-btn-bg)" }}
    >
      {children}
    </button>
  );
}

/** Centered text link under a form ("back to login" and the like). */
export function AuthFooterLink({ href, onClick, children }: { href?: string; onClick?: () => void; children: ReactNode }) {
  const className = "font-bold border-none bg-transparent cursor-pointer text-[13px] no-underline";
  const style = { color: "var(--gg-a2)" };
  return (
    <p className="text-center mt-6">
      {href ? (
        <a href={href} className={className} style={style}>{children}</a>
      ) : (
        <button type="button" onClick={onClick} className={className} style={style}>{children}</button>
      )}
    </p>
  );
}
