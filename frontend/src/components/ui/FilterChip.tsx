import { memo } from "react";

interface FilterChipProps {
  label: string;
  isActive: boolean;
  onClick: () => void;
  disabled?: boolean;
  /** One of a few choices beside a main button: a neutral fill and frame, so the accent stays with the button (ADR 081). */
  quiet?: boolean;
}

export const FilterChip = memo(function FilterChip({
  label,
  isActive,
  onClick,
  disabled,
  quiet = false,
}: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={onClick}
      disabled={disabled}
      className={`gg-chip cursor-pointer text-[14px] whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-40 ${quiet ? "min-h-11 px-2 rounded-xl font-semibold" : "min-h-9 px-3.5 rounded-full border-none font-medium"}`}
      style={quiet ? {
        background: isActive ? "var(--gg-surface3)" : "transparent",
        color: isActive ? "var(--gg-text)" : "var(--gg-text-sub)",
        border: `1.5px solid ${isActive ? "var(--gg-text-muted)" : "var(--gg-border-med)"}`,
      } : {
        background: isActive ? "var(--gg-btn-bg)" : "var(--gg-surface2)",
        color: isActive ? "var(--gg-on-accent)" : "var(--gg-text-sub)",
      }}
    >
      {label}
    </button>
  );
});
