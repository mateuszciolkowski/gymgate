import type { ReactNode } from "react";

/** Actions of a window as one quiet card, instead of a stack of large buttons. */
export function ActionList({ children }: { children: ReactNode }) {
  return (
    <div className="gg-look-radius-md overflow-hidden shrink-0 [&>*+*]:border-t" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border)" }}>
      {children}
    </div>
  );
}

/** One action: what a tap does, a line under it when needed, what is set now on the right. */
export function ActionRow({ label, desc, value, danger, disabled, testId, onClick }: {
  label: string;
  desc?: ReactNode;
  value?: string;
  danger?: boolean;
  disabled?: boolean;
  testId?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      disabled={disabled}
      onClick={onClick}
      className="gg-row w-full pl-4 pr-3 py-2.5 flex items-center gap-2.5 text-left bg-transparent border-0 border-solid cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
      style={{ minHeight: 54, borderColor: "var(--gg-border)" }}
    >
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-semibold leading-snug" style={{ color: danger ? "var(--gg-error)" : "var(--gg-text)" }}>{label}</span>
        {desc && <span className="block mt-0.5 text-label" style={{ color: "var(--gg-text-muted)" }}>{desc}</span>}
      </span>
      {value && <span className="max-w-[45%] truncate text-[14px] font-semibold num-tabular" style={{ color: "var(--gg-text-sub)" }}>{value}</span>}
      {!danger && (
        <svg className="gg-icon shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gg-text-muted)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 18l6-6-6-6" />
        </svg>
      )}
    </button>
  );
}
