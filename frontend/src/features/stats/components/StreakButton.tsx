import { useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { weeksWord } from "@/utils/plural";
import { goalHistory } from "@/utils/progressionStore";
import { streakHint, weeklyHistory, weeklyStreak, type StreakWorkout } from "@/utils/weeklyStreak";
import { WeekSegments, WeeksTimelineModal } from "./WeeksTimelineModal";
import { ThemedIcon } from "@/components/icons/ThemedIcon";

/** Wide streak button at the top of the statistics; opens the timeline of weeks. */
export function StreakButton({ workouts }: { workouts: StreakWorkout[] }) {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const { streak, weeks } = useMemo(() => {
    const goals = goalHistory(user?.weeklyGoals);
    const now = new Date();
    return { streak: weeklyStreak(workouts, now, undefined, goals), weeks: weeklyHistory(workouts, now, undefined, goals) };
  }, [workouts, user?.weeklyGoals]);
  const color = streak.currentWeekDone ? "var(--gg-a2)" : "var(--gg-text)";
  return (
    <>
      <button
        type="button"
        data-testid="stat-card-Seria"
        onClick={() => setOpen(true)}
        className="w-full rounded-2xl p-4 mb-2.5 text-left cursor-pointer transition-transform active:scale-[0.98]"
        style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)", boxShadow: "var(--gg-shadow)" }}
      >
        <span className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ background: "var(--gg-tag-bg)", color: "var(--gg-a2)" }}>
            <svg className="gg-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 2s-5 6-5 11a5 5 0 0010 0C17 8 12 2 12 2z"/>
            </svg>
          </span>
          <span className="flex-1 min-w-0">
            <span className="flex items-baseline gap-1.5">
              <span className="font-barlow font-black text-[28px] leading-none num-tabular" style={{ color }}>{streak.streak}</span>
              <span className="text-[14px] font-bold" style={{ color: "var(--gg-text)" }}>{weeksWord(streak.streak)} z rzędu</span>
            </span>
            <span data-testid="stat-card-hint" className="block text-[12px] mt-1" style={{ color: streak.currentWeekDone ? "var(--gg-a2)" : "var(--gg-text-sub)" }}>
              {streakHint(streak, weeks[0].goal)}
            </span>
          </span>
          <ThemedIcon id="chevronRight" size={16} style={{ color: "var(--gg-text-muted)" }}>
            <svg className="gg-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--gg-text-muted)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </ThemedIcon>
        </span>
        <WeekSegments week={weeks[0]} className="mt-3" />
      </button>
      {open && <WeeksTimelineModal weeks={weeks} onClose={() => setOpen(false)} />}
    </>
  );
}
