import type { ExerciseStats } from "@/types";
import { formatNumber } from "@/utils/numberFormat";

interface ExerciseInsightsProps {
  stats?: ExerciseStats;
  lastSetsSummary?: string;
  /** False on a machine without own previous sessions: "Ostatnio" from the all-machine stats would mislead (#304). */
  lastFromStats?: boolean;
  adviceCopy: { title: string; text: string } | null;
}

/** "Ostatnio" / "Rekord" lines and the progression assistant's advice, above the sets. */
export function ExerciseInsights({ stats, lastSetsSummary, lastFromStats = true, adviceCopy }: ExerciseInsightsProps) {
  return (
    <>
      {stats && (
        <div className="mb-3 mt-2 px-1 text-label num-tabular" style={{ color: "var(--gg-text-muted)" }}>
          {(lastSetsSummary || lastFromStats) && (
            <div className="flex flex-wrap items-baseline gap-x-1.5 mb-0.5">
              <span>Ostatnio:</span>
              <strong className="font-semibold" style={{ color: "var(--gg-text-sub)" }}>
                {lastSetsSummary ?? `${formatNumber(stats.lastWeight)} kg × ${stats.lastReps}`}
              </strong>
            </div>
          )}
          <div className="flex flex-wrap items-baseline gap-x-1.5">
            <span>Rekord:</span>
            <strong className="font-semibold" style={{ color: "var(--gg-a2)" }}>
              {formatNumber(stats.maxWeight)} kg × {stats.maxWeightReps}
            </strong>
          </div>
        </div>
      )}

      {adviceCopy && (
        <div className="mb-3 px-3 py-2 rounded-xl" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-a1)" }}>
          <p className="m-0 text-[13px] font-bold" style={{ color: "var(--gg-a2)" }}>{adviceCopy.title}</p>
          <p className="m-0 mt-0.5 text-[12px]" style={{ color: "var(--gg-text-sub)" }}>{adviceCopy.text}</p>
        </div>
      )}
    </>
  );
}
