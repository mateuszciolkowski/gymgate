import type { ReactNode } from "react";

const PATHS = {
  dumbbell: "M2 9.5v5M5 7v10M19 7v10M22 9.5v5M5 12h14",
  trendUp: "M3 17l6-6 4 4 8-8M15 7h6v6",
  scale: "M7 3h10a4 4 0 014 4v10a4 4 0 01-4 4H7a4 4 0 01-4-4V7a4 4 0 014-4zM7.5 10a4.5 4.5 0 019 0M12 10l1.5-2.5",
  book: "M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5V20",
};

interface StartTileProps {
  icon?: keyof typeof PATHS;
  /** Drawn instead of the icon. */
  picture?: ReactNode;
  label: string;
  text: string;
  testId: string;
  onClick: () => void;
}

/** One thing and one tap under today's workout on Start (ADR 152). Two in a row; an odd last one takes the whole row. */
export function StartTile({ icon, picture, label, text, testId, onClick }: StartTileProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className="gg-card gg-look-card min-w-0 min-h-[104px] p-3.5 flex flex-col justify-between gap-3 text-left cursor-pointer transition-transform active:scale-[0.98]"
      style={{ flex: "1 1 calc(50% - 5px)" }}
    >
      {picture ?? (
        <svg className="gg-icon shrink-0" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: "var(--gg-a2)" }}>
          <path d={PATHS[icon ?? "book"]} />
        </svg>
      )}
      <span className="min-w-0 max-w-full">
        <span className="block text-[12px]" style={{ color: "var(--gg-text-muted)" }}>{label}</span>
        <span className="block text-[15px] leading-5 font-bold line-clamp-3 num-tabular" style={{ color: "var(--gg-text)" }}>{text.replace(/(\d) kg/g, "$1\u00a0kg")}</span>
      </span>
    </button>
  );
}
