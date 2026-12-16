import { memo } from "react";

interface FilterChipProps {
  label: string;
  isActive: boolean;
  onClick: () => void;
  disabled?: boolean;
}

export const FilterChip = memo(function FilterChip({
  label,
  isActive,
  onClick,
  disabled,
}: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={onClick}
      disabled={disabled}
      className="gg-chip min-h-9 px-3.5 rounded-full border-none cursor-pointer text-[14px] font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-40"
      style={{
        background: isActive ? "var(--gg-btn-bg)" : "var(--gg-surface2)",
        color: isActive ? "var(--gg-on-accent)" : "var(--gg-text-sub)",
      }}
    >
      {label}
    </button>
  );
});
