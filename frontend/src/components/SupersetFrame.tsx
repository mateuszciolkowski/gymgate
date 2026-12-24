import type { ReactNode } from "react";

interface SupersetFrameProps {
  /** "⇄ SUPERSERIA" or "⇄ ZALECANA SUPERSERIA". */
  label: string;
  /** Shows the "Rozłącz" pill on the right when given. */
  onUnlink?: () => void;
  testId?: string;
  children: ReactNode;
}

/** The shared frame of a superset pair (#341): accent border, light tint, a pill on the top edge on each side. */
export function SupersetFrame({ label, onUnlink, testId, children }: SupersetFrameProps) {
  const pillLook = "text-label font-bold px-2.5 py-0.5 rounded-full border-none leading-tight tracking-wide";
  return (
    <div
      data-testid={testId}
      className="relative mt-3 mb-2"
      style={{
        border: "1.5px solid var(--gg-a1)",
        background: "color-mix(in srgb, var(--gg-a1) 8%, transparent)",
        borderRadius: 20,
        padding: "14px 8px 0",
      }}
    >
      <span className={`absolute ${pillLook}`} style={{ top: -10, left: 14, background: "var(--gg-a1)", color: "var(--gg-on-accent)" }}>
        {label}
      </span>
      {onUnlink && (
        // The wrapper is positioned, not the button: `.hit-44` makes the button position: relative.
        <span className="absolute flex" style={{ top: -10, right: 14 }}>
          <button
            type="button"
            onClick={onUnlink}
            className={`${pillLook} hit-44 cursor-pointer`}
            style={{ background: "var(--gg-a1)", color: "var(--gg-on-accent)" }}
          >
            Rozłącz
          </button>
        </span>
      )}
      {children}
    </div>
  );
}
