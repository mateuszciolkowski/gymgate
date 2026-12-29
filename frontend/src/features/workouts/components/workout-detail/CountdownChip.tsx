import type { ReactNode } from "react";
import { chipButton } from "./countdown";

interface CountdownChipProps {
  testId: string;
  label: string;
  /** Left out where the label says it all. */
  time?: string;
  done: boolean;
  closeLabel: string;
  onClose: () => void;
  /** The part of the time that is left, 0 to 1. */
  left?: number;
  /** More buttons before the ✕. */
  children?: ReactNode;
}

/** The small pill above the action bar, shared by the rest (#339) and the timer started by hand (#607). */
export function CountdownChip({ testId, label, time, done, closeLabel, onClose, left, children }: CountdownChipProps) {
  return (
    <div
      data-testid={testId}
      role="timer"
      aria-label={label}
      data-done={done || undefined}
      className="gg-chip-in relative flex items-center gap-1 rounded-full pl-3 pr-1.5 py-1 pointer-events-auto"
      style={{
        background: done ? "var(--gg-a1)" : "var(--gg-nav-bg)",
        color: done ? "var(--gg-on-accent)" : "var(--gg-text)",
        border: "1px solid var(--gg-border-med)",
        boxShadow: "var(--gg-shadow-elevated)",
        backdropFilter: "blur(20px)",
      }}
    >
      <span className="text-[13px] font-bold mr-1" aria-live="polite">{label}</span>
      {time && <span className="text-[18px] font-extrabold num-tabular min-w-[3ch] text-center" aria-live="off">{time}</span>}
      {children}
      <button type="button" aria-label={closeLabel} className={chipButton} onClick={onClose} style={{ background: "transparent", color: "inherit" }}>
        ✕
      </button>
      {left !== undefined && !done && <span aria-hidden="true" data-testid="time-left" className="gg-chip-left" style={{ transform: `scaleX(${left})` }} />}
    </div>
  );
}
