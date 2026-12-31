import type { ReactNode } from "react";

interface FilterPillProps {
  active: boolean;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}

export function FilterPill({ active, pressed, onClick, children }: FilterPillProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className="gg-chip min-h-11 leading-tight px-3.5 rounded-lg text-[13px] font-bold cursor-pointer transition-colors flex items-center justify-center gap-1.5"
      style={{
        background: active ? "var(--gg-surface)" : "var(--gg-surface2)",
        color: active ? "var(--gg-a2)" : "var(--gg-text-sub)",
        border: active ? "1px solid var(--gg-a1)" : "1px solid var(--gg-border)",
      }}
    >
      {children}
    </button>
  );
}
