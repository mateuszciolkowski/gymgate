import { Modal } from "@/components/ui";
import { workoutsWord } from "@/utils/plural";
import type { WeekSummary } from "@/utils/weeklyStreak";

/** One segment per workout of the week's goal, filled for each one done. */
export function WeekSegments({ week, className }: { week: WeekSummary; className?: string }) {
  return (
    <span data-week="" className={`flex gap-1 ${className ?? ""}`} aria-hidden="true">
      {Array.from({ length: week.goal }, (_, i) => (
        <span key={i} className="h-1.5 flex-1 rounded-full origin-left" style={{ background: i < week.count ? "var(--gg-a1)" : "var(--gg-surface3)" }} />
      ))}
    </span>
  );
}

/** Timeline of weeks, newest first: workouts done and the goal each week had (#257, ADR 021). Opened from the streak button. */
export function WeeksTimelineModal({ weeks, onClose }: { weeks: WeekSummary[]; onClose: () => void }) {
  const met = weeks.filter((w) => w.count >= w.goal).length;
  return (
    <Modal isOpen onClose={onClose} title="Tydzień po tygodniu" subtitle={`Cel osiągnięty: ${met} z ${weeks.length} tyg.`}>
      <ul className="m-0 p-0 list-none overflow-y-auto" style={{ maxHeight: "60dvh" }}>
        {weeks.map((week, i) => {
          const done = week.count >= week.goal;
          const last = i === weeks.length - 1;
          const goalChanged = !last && weeks[i + 1].goal !== week.goal;
          return (
            <li key={week.label} className="flex gap-3">
              <span className="flex flex-col items-center shrink-0" aria-hidden="true">
                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold num-tabular shrink-0"
                  style={{
                    background: done ? "var(--gg-btn-bg)" : "var(--gg-surface2)",
                    border: `1.5px solid ${done || i === 0 ? "var(--gg-a1)" : "var(--gg-border-med)"}`,
                    color: done ? "var(--gg-on-accent)" : "var(--gg-text-muted)",
                  }}
                >
                  {done ? (
                    <svg className="gg-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-9"/></svg>
                  ) : week.count}
                </span>
                {!last && <span className="w-0.5 flex-1" style={{ background: "var(--gg-border-med)" }} />}
              </span>
              <div className={`flex-1 min-w-0 pt-1 ${last ? "" : "pb-5"}`}>
                <div className="flex items-baseline justify-between gap-2 text-[13px]">
                  <span className="font-semibold" style={{ color: "var(--gg-text)" }}>
                    {week.label}
                    {i === 0 && <span className="font-normal text-[12px]" style={{ color: "var(--gg-text-muted)" }}> · ten tydzień</span>}
                  </span>
                  <span className="font-bold num-tabular shrink-0" style={{ color: done ? "var(--gg-a2)" : "var(--gg-text-sub)" }}>
                    {week.count} z {week.goal}{done && <span className="sr-only">, cel osiągnięty</span>}
                  </span>
                </div>
                <WeekSegments week={week} className="mt-2" />
                {goalChanged && (
                  <p className="m-0 mt-2 text-[12px]" style={{ color: "var(--gg-text-muted)" }}>
                    Od tego tygodnia cel: {week.goal} {workoutsWord(week.goal)}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
