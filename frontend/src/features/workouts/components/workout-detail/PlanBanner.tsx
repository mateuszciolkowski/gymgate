import type { WorkoutPlanItem } from "@/types";

interface PlanBannerProps {
  /** Next plan exercise, or null when every plan exercise is added or skipped. */
  next: WorkoutPlanItem | null;
  onAdd: (exerciseId: string) => void;
  onSkip: (exerciseId: string) => void;
  /** Plan exercises still to add (not added, not skipped). "Dodaj wszystkie" shows from 2. */
  remainingCount?: number;
  onAddAll?: () => void;
}

/** "Kolejne z planu" banner with "Pomiń", or the "all added" indicator. */
export function PlanBanner({ next, onAdd, onSkip, remainingCount = 0, onAddAll }: PlanBannerProps) {
  return (
    <>
      {/* Plan banner — next exercise */}
      {next && (
        <div className="gg-banner gg-look-banner mb-3 flex flex-col rounded-xl overflow-hidden">
          <div className="flex">
          <button
            onClick={() => onAdd(next.exerciseId)}
            className="flex-1 flex items-center gap-2.5 p-3.5 text-left border-none cursor-pointer min-w-0"
            style={{ background: "transparent", color: "var(--gg-text)" }}
          >
            <span className="gg-chip gg-look-active-fill text-label font-bold px-2 py-0.5 rounded-lg" style={{ color: "var(--gg-active-border)" }}>
              Kolejne z planu
            </span>
            <span className="font-bold text-[14px] truncate">{next.exercise.name}</span>
          </button>
          <button
            onClick={() => onSkip(next.exerciseId)}
            className="gg-btn-secondary flex items-center gap-1.5 px-3.5 border-none cursor-pointer shrink-0 text-[12px] font-bold transition-colors"
            style={{ background: "var(--gg-surface2)", borderLeft: "1px solid var(--gg-border)", color: "var(--gg-text-muted)" }}
          >
            <svg className="gg-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="5 4 15 12 5 20 5 4" />
              <line x1="19" y1="5" x2="19" y2="19" />
            </svg>
            <span>Pomiń</span>
          </button>
          </div>
          {onAddAll && remainingCount > 1 && (
            <button
              onClick={onAddAll}
              className="gg-btn-secondary border-none cursor-pointer py-2 text-[12px] font-bold"
              style={{ background: "var(--gg-surface2)", borderTop: "1px solid var(--gg-border)", color: "var(--gg-text-muted)" }}
            >
              Dodaj wszystkie ({remainingCount})
            </button>
          )}
        </div>
      )}

      {/* Plan completed indicator */}
      {!next && (
        <div
          className="gg-banner gg-look-active mb-3 flex items-center justify-center gap-2 rounded-xl py-3 px-4"
          style={{ color: "var(--gg-active-border)" }}
        >
          <svg className="gg-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12l5 5 9-9"/>
          </svg>
          <span className="text-[12px] font-bold">Wszystkie ćwiczenia z planu zostały dodane</span>
        </div>
      )}
    </>
  );
}
