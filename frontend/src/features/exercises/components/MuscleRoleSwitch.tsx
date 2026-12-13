interface MuscleRoleSwitchProps {
  /** The group's name, for the screen-reader label. */
  label: string;
  primary: boolean;
  /** The last main group cannot become secondary (ADR 017: at least one main group). */
  lockMain: boolean;
  disabled?: boolean;
  onChange: (primary: boolean) => void;
}

/** "Główna | Dodatkowa" under each chosen muscle group in the exercise forms (ADR 017). */
export function MuscleRoleSwitch({ label, primary, lockMain, disabled, onChange }: MuscleRoleSwitchProps) {
  const option = (value: boolean, text: string) => {
    const on = primary === value;
    return (
      <button
        type="button"
        aria-pressed={on}
        disabled={disabled || (!value && lockMain && primary)}
        onClick={() => onChange(value)}
        className="flex-1 min-h-9 rounded-[10px] text-[13px] font-semibold cursor-pointer border-none disabled:cursor-not-allowed"
        style={{
          background: on ? "var(--gg-surface)" : "transparent",
          color: on ? "var(--gg-text)" : "var(--gg-text-muted)",
          boxShadow: on ? "var(--gg-shadow)" : "none",
          opacity: !on && !value && lockMain ? 0.5 : 1,
        }}
      >
        {text}
      </button>
    );
  };
  return (
    <div role="group" aria-label={`Rola: ${label}`} className="flex gap-1 p-1 rounded-[12px]" style={{ background: "var(--gg-surface2)" }}>
      {option(true, "Główna")}
      {option(false, "Dodatkowa")}
    </div>
  );
}
