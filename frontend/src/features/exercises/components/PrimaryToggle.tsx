interface PrimaryToggleProps {
  on: boolean;
  disabled?: boolean;
  onToggle: () => void;
}

/** "Wiodąca" chip next to a chosen muscle group in the exercise forms (ADR 017). */
export function PrimaryToggle({ on, disabled, onToggle }: PrimaryToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      disabled={disabled}
      className="px-3 min-h-11 rounded-[12px] text-[12px] font-bold cursor-pointer flex-shrink-0"
      style={{
        background: on ? "var(--gg-a1)" : "var(--gg-surface)",
        color: on ? "#fff" : "var(--gg-text-sub)",
        border: `1.5px solid ${on ? "var(--gg-a1)" : "var(--gg-border)"}`,
      }}
    >
      Wiodąca
    </button>
  );
}

export const PRIMARY_HINT = "Zaznacz partie wiodące; pozostałe liczą się jako poboczne (pół serii).";
