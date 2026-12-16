import type { ReactNode } from "react";
import { createPortal } from "react-dom";

interface NumPadProps {
  /** Without the safe area at the bottom. */
  height: number;
  /** The weight takes a decimal comma, reps do not. */
  decimal: boolean;
  onKey: (key: string) => void;
  onBackspace: () => void;
}

/** Digits at the bottom of the screen in place of the phone keyboard (#262). A tap keeps the focus in the field. */
export function NumPad({ height, decimal, onKey, onBackspace }: NumPadProps) {
  const key = (label: string, text: ReactNode, onClick: () => void) => (
    <button
      key={label}
      type="button"
      tabIndex={-1}
      aria-label={label}
      onClick={onClick}
      className="flex items-center justify-center rounded-xl border-none cursor-pointer select-none font-barlow font-bold text-[17px] num-tabular active:opacity-60"
      style={{ background: "var(--gg-surface3)", color: "var(--gg-text)", touchAction: "manipulation" }}
    >
      {text}
    </button>
  );
  // In a portal: the exercise card moves with a transform, which would pin "fixed" to the card.
  // React events still bubble to that card, so pointerdown stops here and a slide over the keys does not swipe it.
  return createPortal(
    <div
      role="group"
      aria-label="Klawiatura numeryczna"
      data-testid="num-pad"
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.preventDefault()}
      className="fixed inset-x-0 bottom-0 z-50 px-3 pt-3"
      style={{
        background: "var(--gg-surface)",
        borderTop: "1px solid var(--gg-border-med)",
        height: `calc(${height}px + env(safe-area-inset-bottom))`,
        paddingBottom: "calc(12px + env(safe-area-inset-bottom))",
      }}
    >
      <div className="mx-auto max-w-xl h-full grid grid-cols-3 grid-rows-4 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => key(d, d, () => onKey(d)))}
        {decimal ? key("Przecinek", ",", () => onKey(",")) : <span />}
        {key("0", "0", () => onKey("0"))}
        {key(
          "Usuń cyfrę",
          <svg className="gg-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 5H9l-7 7 7 7h12a1 1 0 001-1V6a1 1 0 00-1-1z"/><path d="M17 9l-6 6M11 9l6 6"/>
          </svg>,
          onBackspace,
        )}
      </div>
    </div>,
    document.body,
  );
}
