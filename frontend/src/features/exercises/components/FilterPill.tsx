import type { ReactNode } from "react";
import type { TourStepId } from "@/utils/tour";

interface FilterPillProps {
  active: boolean;
  pressed?: boolean;
  hasPopup?: boolean;
  /** Marks the button for the guide. */
  tour?: TourStepId;
  onClick: () => void;
  children: ReactNode;
}

export function FilterPill({ active, pressed, hasPopup, tour, onClick, children }: FilterPillProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      data-tour={tour}
      aria-haspopup={hasPopup ? "dialog" : undefined}
      onClick={onClick}
      className="gg-chip min-h-11 leading-tight px-3.5 rounded-lg text-[13px] font-bold cursor-pointer transition-colors flex items-center gap-1.5"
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
