import { useMemo } from "react";
import { Button } from "@/components/ui";
import { planParts } from "@/features/exercises/musclePick";
import type { Exercise, Workout, WorkoutPlan } from "@/types";
import { bodyPartLabel } from "@/utils/muscles";
import { dayTitle, lastDoneDate, recommendedDayId, startDays, type PlanGroup } from "@/utils/planDays";
import { fmtDuration } from "@/utils/formatDuration";
import { daySeconds, userPace } from "@/utils/planTime";
import { exercisesWord } from "@/utils/plural";
import { loadProgressionSettings } from "@/utils/progressionStore";
import { mainWorkouts, trainedToday } from "@/utils/workoutDates";

interface TodayPlanProps {
  /** The active plan (ADR 067). */
  group: PlanGroup<WorkoutPlan>;
  workouts: Workout[];
  exercises: Exercise[];
  disabled?: boolean;
  onStart: (plan: WorkoutPlan) => void;
}

const dayMonth = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
/** The small line may wrap on a narrow phone, but only between its parts. */
const unbroken = (text: string) => text.replace(/ /g, "\u00a0");

/**
 * The active plan as a start (ADR 076), the same on Start and in "Nowy trening": the day whose turn it is with one big
 * button, the plan's other days as quiet rows under it (extra days last, ADR 070).
 */
export function TodayPlan({ group, workouts, exercises, disabled, onStart }: TodayPlanProps) {
  const exercisesById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const todayId = useMemo(() => recommendedDayId(group.days, workouts), [group, workouts]);
  const days = startDays(group.days);
  const today = days.find((d) => d.id === todayId);
  const others = days.filter((d) => d !== today);
  const lastDone = today ? lastDoneDate(today.id, workouts) : null;
  const oneDay = group.programId === null;
  const pace = useMemo(() => userPace(workouts, exercisesById), [workouts, exercisesById]);
  const seconds = today
    ? daySeconds(today.items.map((i) => ({ exercise: exercisesById.get(i.exerciseId) ?? i.exercise, supersetGroup: i.supersetGroup })), loadProgressionSettings(), pace)
    : 0;
  const parts = today ? planParts(today, exercisesById, 4) : [];
  return (
    <div className="flex flex-col gap-2.5">
      {today && (
        <div className="gg-card gg-look-card p-4 flex flex-col gap-3" data-testid="today-plan" style={{ borderColor: "var(--gg-a1)" }}>
          <div className="min-w-0">
            <div className="text-label font-bold" style={{ color: "var(--gg-a1)" }}>{trainedToday(mainWorkouts(workouts, group.days)) ? "Następny" : "Dziś"}</div>
            <h2 className="font-barlow font-extrabold text-[22px] leading-tight m-0 line-clamp-2" style={{ color: "var(--gg-text)" }}>
              {dayTitle(today)}
            </h2>
            <p className="text-[13px] m-0 mt-1 num-tabular" style={{ color: "var(--gg-text-muted)" }}>
              {[
                oneDay ? null : group.name,
                unbroken(`${today.items.length} ${exercisesWord(today.items.length)}`),
                seconds > 0 && unbroken(`ok. ${fmtDuration(seconds)}`),
                lastDone && unbroken(`ostatnio ${dayMonth(lastDone)}`),
              ].filter(Boolean).join(" · ")}
            </p>
            {parts.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {parts.map((p) => (
                  <span key={p} className="gg-chip gg-look-row text-label font-medium px-2 py-0.5 rounded-full" style={{ color: "var(--gg-text-sub)" }}>
                    {bodyPartLabel(p)}
                  </span>
                ))}
              </div>
            )}
          </div>
          <Button size="lg" fullWidth data-tour="start" disabled={disabled} onClick={() => onStart(today)}>
            Rozpocznij trening
          </Button>
        </div>
      )}
      {others.length > 0 && (
        <div className="flex flex-col gap-2" data-testid="other-days">
          <div className="text-label font-bold mt-1" style={{ color: "var(--gg-text-sub)" }}>
            {today ? "Inny dzień planu" : group.name}
          </div>
          {others.map((day) => (
            <button
              key={day.id}
              type="button"
              disabled={disabled}
              onClick={() => onStart(day)}
              className="gg-list-row gg-look-row w-full min-h-[52px] px-3.5 py-2 rounded-xl text-left flex items-center gap-2 cursor-pointer transition-transform active:scale-[0.98] disabled:opacity-50"
              style={{ color: "var(--gg-text)" }}
            >
              <span className="flex-1 min-w-0 text-[15px] font-bold truncate">{dayTitle(day)}</span>
              {day.dayOptional && (
                <span data-testid={`home-extra-${day.id}`} className="gg-chip shrink-0 text-label font-bold px-2 py-0.5 rounded-full" style={{ color: "var(--gg-text-muted)" }}>
                  Dodatkowy
                </span>
              )}
              <span className="text-[12px] shrink-0 num-tabular" style={{ color: "var(--gg-text-muted)" }}>{day.items.length} ćw.</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="gg-icon gg-row-chevron shrink-0" style={{ color: "var(--gg-text-muted)" }}>
                <polyline points="9 6 15 12 9 18" />
              </svg>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
