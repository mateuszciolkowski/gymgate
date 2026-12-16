import { IconButton } from "./IconButton";

/** Show/hide eye of a password field (#205). Absolutely placed inside a `relative` wrapper; the hit area is 44x44 via IconButton. */
export function PasswordToggle({ shown, onToggle, disabled }: { shown: boolean; onToggle: () => void; disabled?: boolean }) {
  return (
    <IconButton
      label={shown ? "Ukryj hasło" : "Pokaż hasło"}
      variant="ghost"
      size={32}
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={shown}
      style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", color: "var(--gg-text-muted)" }}
    >
      <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
        {shown && <line x1="3" y1="3" x2="21" y2="21" />}
      </svg>
    </IconButton>
  );
}
