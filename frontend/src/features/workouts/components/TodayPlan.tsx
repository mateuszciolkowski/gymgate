import { useMemo } from "react";
import { Button } from "@/components/ui";
import type { Exercise, Workout, WorkoutPlan } from "@/types";
import { dayTitle, lastDoneDate, otherDays, recommendedDayId, type PlanGroup } from "@/utils/planDays";
import { fmtDuration } from "@/utils/formatDuration";
import { daySeconds, userPace } from "@/utils/planTime";
import { exercisesWord } from "@/utils/plural";
import { loadProgressionSettings } from "@/utils/progressionStore";
import { mainWorkouts, trainedToday } from "@/utils/workoutDates";
import { StartRow } from "./OtherWorkouts";
import { PhotoStrip } from "./PhotoStrip";

interface TodayPlanProps {
  /** The active plan (ADR 067). */
  group: PlanGroup<WorkoutPlan>;
  workouts: Workout[];
  exercises: Exercise[];
  disabled?: boolean;
  /** Above the day's name instead of "Dzisiejszy trening". */
  label?: string;
  /** Start shows only today's day; the others open from a line under the button (ADR 172). */
  onOthers?: () => void;
  onStart: (plan: WorkoutPlan) => void;
}

const dayMonth = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
/** Under the name of another day: what is in it and when it was done last. */
const dayNote = (day: WorkoutPlan, workouts: Workout[]) => {
  const last = lastDoneDate(day.id, workouts);
  return [
    day.dayOptional && "dodatkowy",
    `${day.items.length} ${exercisesWord(day.items.length)}`,
    last && `ostatnio ${new Date(last).toLocaleDateString("pl-PL", { day: "numeric", month: "long" })}`,
  ].filter(Boolean).join(", ");
};
/** The small line may wrap on a narrow phone, but only between its parts. */
const unbroken = (text: string) => text.replace(/ /g, "\u00a0");

/**
 * The active plan as a start (ADR 076), the same on Start and in "Nowy trening": the day whose turn it is with one big
 * button and its exercises in pictures (ADR 141), the plan's other days as quiet rows under it (extra days last, ADR 070).
 */
export function TodayPlan({ group, workouts, exercises, disabled, label, onOthers, onStart }: TodayPlanProps) {
  const exercisesById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const todayId = useMemo(() => recommendedDayId(group.days, workouts), [group, workouts]);
  const today = group.days.find((d) => d.id === todayId);
  const lastDone = today ? lastDoneDate(today.id, workouts) : null;
  const oneDay = group.programId === null;
  const pace = useMemo(() => userPace(workouts, exercisesById), [workouts, exercisesById]);
  const seconds = today
    ? daySeconds(today.items.map((i) => ({ exercise: exercisesById.get(i.exerciseId) ?? i.exercise, supersetGroup: i.supersetGroup })), loadProgressionSettings(), pace)
    : 0;
  return (
    <div className="flex flex-col gap-2.5">
      {today && (
        <div className="gg-card gg-look-card p-4 flex flex-col gap-3" data-testid="today-plan" style={{ borderColor: "var(--gg-a1)" }}>
          <div className="min-w-0">
            <div className="text-label font-bold" style={{ color: "var(--gg-a1)" }}>{label ?? (trainedToday(mainWorkouts(workouts, group.days)) ? "Następny trening" : "Dzisiejszy trening")}</div>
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
          </div>
          <PhotoStrip exercises={today.items.map((i) => exercisesById.get(i.exerciseId)).filter((e) => e !== undefined)} total={today.items.length} />
          <Button size="lg" fullWidth data-tour="start" disabled={disabled} onClick={() => onStart(today)}>
            Rozpocznij trening
          </Button>
          {onOthers && otherDays(group, workouts).length > 0 && (
            <button type="button" data-testid="open-days" onClick={onOthers} className="hit-44 self-center min-h-8 px-3 border-0 bg-transparent cursor-pointer text-[13px] font-semibold" style={{ color: "var(--gg-text-sub)" }}>
              Inny dzień planu
            </button>
          )}
        </div>
      )}
      {!(onOthers && today) && <OtherDays group={group} workouts={workouts} title={today ? "Inny dzień planu" : group.name} disabled={disabled} onStart={onStart} />}
    </div>
  );
}

/** The plan's days whose turn it is not (extra days last, ADR 070): each starts with one tap. */
export function OtherDays({ group, workouts, title, disabled, onStart }: Pick<TodayPlanProps, "group" | "workouts" | "disabled" | "onStart"> & { title?: string }) {
  const others = otherDays(group, workouts);
  if (others.length === 0) return null;
  return (
    <div className="flex flex-col gap-2" data-testid="other-days">
      {title && <div className="text-label font-bold mt-1" style={{ color: "var(--gg-text-sub)" }}>{title}</div>}
      {others.map((day) => (
        <StartRow key={day.id} label={dayTitle(day)} subLabel={dayNote(day, workouts)} disabled={!!disabled} onClick={() => onStart(day)} />
      ))}
    </div>
  );
}
