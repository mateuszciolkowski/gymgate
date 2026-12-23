import type { ReactNode } from "react";

interface NumPadProps {
  /** The weight takes a decimal comma, reps do not. */
  decimal: boolean;
  onKey: (key: string) => void;
  onBackspace: () => void;
}

/** Digits of the set panel in place of the phone keyboard (#262, ADR 094). A tap keeps the focus in the field. */
export function NumPad({ decimal, onKey, onBackspace }: NumPadProps) {
  const key = (label: string, text: ReactNode, onClick: () => void) => (
    <button
      key={label}
      type="button"
      tabIndex={-1}
      aria-label={label}
      onClick={onClick}
      className="h-[clamp(44px,6.1dvh,52px)] flex items-center justify-center rounded-[14px] border-none cursor-pointer select-none font-barlow font-bold text-[22px] num-tabular active:opacity-60"
      style={{ background: "var(--gg-surface2)", color: "var(--gg-text)", touchAction: "manipulation" }}
    >
      {text}
    </button>
  );
  return (
    <div role="group" aria-label="Klawiatura numeryczna" data-testid="num-pad" className="grid grid-cols-3 gap-[7px]">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => key(d, d, () => onKey(d)))}
      {decimal ? key("Przecinek", ",", () => onKey(",")) : <span />}
      {key("0", "0", () => onKey("0"))}
      {key(
        "Usuń cyfrę",
        <svg className="gg-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 5H9l-7 7 7 7h12a1 1 0 001-1V6a1 1 0 00-1-1z"/><path d="M17 9l-6 6M11 9l6 6"/>
        </svg>,
        onBackspace,
      )}
    </div>
  );
}
