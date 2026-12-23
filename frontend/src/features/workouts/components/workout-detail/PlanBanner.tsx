import type { WorkoutPlanItem } from "@/types";

interface PlanBannerProps {
  /** Next plan exercise, or null when every plan exercise is added or skipped. */
  next: WorkoutPlanItem | null;
  onAdd: (exerciseId: string) => void;
  onSkip: (exerciseId: string) => void;
  /** Under the exercise being done: no highlight, the list sets the gap (ADR 090). */
  quiet?: boolean;
}

/** "Kolejne z planu" banner with "Pomiń", only while a plan exercise is missing (ADR 076, 090). */
export function PlanBanner({ next, onAdd, onSkip, quiet = false }: PlanBannerProps) {
  return (
    <>
      {/* Plan banner — next exercise */}
      {next && (
        <div data-testid="plan-banner" className={`gg-banner ${quiet ? "gg-look-panel" : "gg-look-banner mb-3"} flex flex-col rounded-xl overflow-hidden`}>
          <div className="flex">
          <button
            onClick={() => onAdd(next.exerciseId)}
            className="flex-1 flex flex-col items-start gap-1 px-3.5 py-2.5 text-left border-none cursor-pointer min-w-0"
            style={{ background: "transparent", color: "var(--gg-text)" }}
          >
            <span className="gg-chip gg-look-active-fill text-label font-bold px-2 py-0.5 rounded-lg" style={{ color: "var(--gg-active-border)" }}>
              Kolejne z planu
            </span>
            <span className="font-bold text-[14px] leading-snug line-clamp-2">{next.exercise.name}</span>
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
        </div>
      )}
    </>
  );
}
