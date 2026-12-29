import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { bounceIn, move, rollValue } from "@/utils/motion";
import { useAuth } from "@/contexts/AuthContext";
import { weeksWord } from "@/utils/plural";
import { goalHistory, loadDeviceValue, saveDeviceValue } from "@/utils/progressionStore";
import { localDayNumber, streakHint, weekIndex, weeklyHistory, weeklyStreak, type StreakWorkout } from "@/utils/weeklyStreak";
import { WeekSegments, WeeksTimelineModal } from "./WeeksTimelineModal";
import { ThemedIcon } from "@/components/icons/ThemedIcon";

/** The week whose goal was already celebrated on this device; the same key in the app. */
const WEEK_SEEN_KEY = "weekGoalSeen";

/** Wide streak button at the top of the statistics; opens the timeline of weeks. */
export function StreakButton({ workouts }: { workouts: StreakWorkout[] }) {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const { streak, weeks } = useMemo(() => {
    const goals = goalHistory(user?.weeklyGoals);
    const now = new Date();
    return { streak: weeklyStreak(workouts, now, undefined, goals), weeks: weeklyHistory(workouts, now, undefined, goals) };
  }, [workouts, user?.weeklyGoals]);
  // The first look after reaching the goal shows the streak growing, once a week (ADR 138).
  const card = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const week = String(weekIndex(localDayNumber(new Date())));
    if (!streak.currentWeekDone || loadDeviceValue(WEEK_SEEN_KEY) === week) return;
    saveDeviceValue(WEEK_SEEN_KEY, week);
    const el = card.current!;
    void move(el.querySelector("[data-week] > :last-child"), [{ transform: "scaleX(0)" }, { transform: "none" }], 300);
    bounceIn(el.querySelector("[data-flame]"), 0.7, 420, 120);
    rollValue(el.querySelector<HTMLElement>(".gg-stat-value"), String(streak.streak - 1), true, 300);
  }, [streak.currentWeekDone, streak.streak]);
  const color = streak.currentWeekDone ? "var(--gg-a2)" : "var(--gg-text)";
  return (
    <>
      <button
        ref={card}
        type="button"
        data-testid="stat-card-Seria"
        data-tour="streak"
        onClick={() => setOpen(true)}
        className="gg-card gg-stat gg-look-panel gg-look-shadow w-full rounded-2xl p-4 mb-2.5 text-left cursor-pointer transition-transform active:scale-[0.98]"
      >
        <span className="flex items-center gap-3">
          <span data-flame="" className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ background: "var(--gg-tag-bg)", color: "var(--gg-a2)" }}>
            <svg className="gg-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 2s-5 6-5 11a5 5 0 0010 0C17 8 12 2 12 2z"/>
            </svg>
          </span>
          <span className="flex-1 min-w-0">
            <span className="flex items-baseline gap-1.5">
              <span className="gg-roll inline-block"><span className="gg-stat-value block font-barlow font-black text-[28px] leading-none num-tabular" style={{ color }}>{streak.streak}</span></span>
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
