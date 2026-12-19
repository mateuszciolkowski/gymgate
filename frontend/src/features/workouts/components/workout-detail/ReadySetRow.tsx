import { formatNumber } from "@/utils/numberFormat";

interface ReadySetRowProps {
  setNumber: number;
  weight: string;
  reps: string;
  /** The numbers open the editor with these values. */
  onEdit: () => void;
  /** The tick saves exactly these values. */
  onSave: () => void;
}

/** "Gotowa seria" (#333): the next set as a dashed row; the tick saves it, the numbers open the editor. */
export function ReadySetRow({ setNumber, weight, reps, onEdit, onSave }: ReadySetRowProps) {
  return (
    <div
      data-testid="ready-set"
      className="flex items-center gap-2 w-full rounded-xl px-3 py-1.5"
      style={{ background: "transparent", border: "1.5px dashed var(--gg-a1)" }}
    >
      <span className="text-[12px] font-bold w-6 shrink-0 text-center num-tabular" style={{ color: "var(--gg-text-muted)" }}>
        #{setNumber}
      </span>
      <button
        type="button"
        data-testid="ready-set-edit"
        onClick={onEdit}
        className="flex-1 min-w-0 flex items-center justify-center gap-1.5 num-tabular bg-transparent border-none cursor-pointer py-2"
        style={{ color: "var(--gg-text)" }}
      >
        <span className="font-barlow font-extrabold text-[18px]">{formatNumber(weight)}</span>
        <span className="text-[12px] font-medium" style={{ color: "var(--gg-text-muted)" }}>kg</span>
        <span className="text-[14px] px-0.5 font-bold opacity-40">×</span>
        <span className="font-barlow font-extrabold text-[18px]">{reps}</span>
        <span className="text-[12px] font-medium" style={{ color: "var(--gg-text-muted)" }}>powt.</span>
      </button>
      <button
        type="button"
        data-testid="ready-set-save"
        aria-label="Zapisz serię"
        onClick={onSave}
        className="shrink-0 w-11 h-11 rounded-xl border-none cursor-pointer flex items-center justify-center transition-all active:scale-95"
        style={{ background: "var(--gg-a1)", color: "var(--gg-on-accent)" }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </button>
    </div>
  );
}
