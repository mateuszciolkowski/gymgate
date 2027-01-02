import { useMemo, useState } from "react";
import type { Workout } from "@/types";
import { sessionTimeline } from "@/utils/sessionTimeline";
import { useStatsUnit } from "@/utils/weightUnitStore";

/** Sessions per page; "Pokaż więcej" adds another page. */
const SESSIONS_PAGE = 12;

/** "Ostatnie treningi" of an exercise as a month timeline (ADR 064), the gym on each session (ADR 084). */
export function SessionHistoryCard({ workouts, exerciseId, gymOf, order }: { workouts: Workout[]; exerciseId: string; gymOf: (workoutId: string) => string | null; /** Chosen elsewhere on the screen: no switch here. */ order?: "desc" | "asc" }) {
  const [ownSort, setDateSort] = useState<"desc" | "asc">("desc");
  const dateSort = order ?? ownSort;
  const [shownSessions, setShownSessions] = useState(SESSIONS_PAGE);
  const unit = useStatsUnit();
  const timeline = useMemo(
    () => sessionTimeline(workouts, exerciseId, { order: dateSort, limit: shownSessions, gymOf, unit }),
    [workouts, exerciseId, dateSort, shownSessions, gymOf, unit],
  );
  return (
    <div className="gg-card gg-look-panel gg-look-shadow rounded-2xl overflow-hidden">
      <div
        className="flex items-center justify-between px-4 py-3 border-b"
        style={{ borderColor: "var(--gg-border)" }}
      >
        <p className="gg-section-label text-[12px] font-bold" style={{ color: "var(--gg-text-muted)" }}>
          Ostatnie treningi
        </p>
        {!order && <div className="flex rounded-lg overflow-hidden p-0.5" style={{ background: "var(--gg-surface2)" }}>
          {(["desc", "asc"] as const).map((dir) => (
            <button
              key={dir}
              type="button"
              aria-pressed={dateSort === dir}
              onClick={() => setDateSort(dir)}
              className="px-2.5 py-1 text-label font-bold border-none cursor-pointer rounded-lg transition-all"
              style={{
                background: dateSort === dir ? "var(--gg-a1)" : "transparent",
                color: dateSort === dir ? "var(--gg-on-accent)" : "var(--gg-text-muted)",
              }}
            >
              {dir === "desc" ? "Najnowsze" : "Najstarsze"}
            </button>
          ))}
        </div>}
      </div>

      {timeline.months.map((month) => (
        <div key={month.key} data-testid="session-month">
          <div className="flex items-center gap-2 px-4 pt-3 pb-1">
            <span className="text-[12px] font-bold" style={{ color: "var(--gg-text-sub)" }}>
              {month.label}
            </span>
            <span className="flex-1 h-px" style={{ background: "var(--gg-border)" }} />
          </div>
          <ol className="list-none m-0 px-4 pb-1">
            {month.sessions.map((session, i) => (
              <li key={session.workoutId} data-testid="session-row" className="relative flex gap-3 num-tabular">
                <div className="relative flex flex-col items-center w-3 shrink-0" aria-hidden="true">
                  <span className="w-px flex-1" style={{ background: i === 0 ? "transparent" : "var(--gg-border-med)" }} />
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ background: session.change === "up" ? "var(--gg-a1)" : session.change === "down" ? "var(--gg-error)" : "var(--gg-border-med)" }}
                  />
                  <span className="w-px flex-1" style={{ background: i === month.sessions.length - 1 ? "transparent" : "var(--gg-border-med)" }} />
                </div>
                <div className="flex-1 min-w-0 py-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-semibold" style={{ color: "var(--gg-text-muted)" }}>
                      {session.day}
                    </span>
                    {session.change && session.change !== "same" && (
                      <span
                        className="text-[12px] font-bold"
                        aria-label={session.change === "up" ? "cięższa niż poprzednio" : "lżejsza niż poprzednio"}
                        style={{ color: session.change === "up" ? "var(--gg-a1)" : "var(--gg-error)" }}
                      >
                        {session.change === "up" ? "▲" : "▼"}
                      </span>
                    )}
                    {session.gym && (
                      <span data-testid="session-gym" className="gg-chip text-[12px] font-semibold px-2 py-0.5 rounded-full truncate" style={{ background: "var(--gg-surface2)", color: "var(--gg-text-sub)" }}>
                        {session.gym}
                      </span>
                    )}
                  </div>
                  <div className="text-[14px] font-bold" style={{ color: "var(--gg-text)" }}>
                    {session.sets}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ))}
      {timeline.total > shownSessions && (
        <button
          type="button"
          onClick={() => setShownSessions((n) => n + SESSIONS_PAGE)}
          className="w-full py-3 text-[13px] font-semibold bg-transparent border-none border-t cursor-pointer"
          style={{ color: "var(--gg-a1)", borderTop: "1px solid var(--gg-border)" }}
        >
          Pokaż więcej ({timeline.total - shownSessions})
        </button>
      )}
    </div>
  );
}
