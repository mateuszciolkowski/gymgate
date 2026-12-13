import { useMemo } from "react";
import { Modal } from "@/components/ui";
import { workoutsWord } from "@/utils/plural";
import { weeklyHistory, type StreakWorkout } from "@/utils/weeklyStreak";

interface WeeksModalProps {
  workouts: StreakWorkout[];
  goal: number;
  onClose: () => void;
}

/** Workouts done in each week, next to the weekly goal (#257). Opened from the "Seria" tile. */
export function WeeksModal({ workouts, goal, onClose }: WeeksModalProps) {
  const weeks = useMemo(() => weeklyHistory(workouts, new Date()), [workouts]);
  return (
    <Modal isOpen onClose={onClose} title="Tydzień po tygodniu" subtitle={`Cel: ${goal} ${workoutsWord(goal)} w tygodniu`}>
      <ul className="m-0 p-0 list-none overflow-y-auto flex flex-col gap-2" style={{ maxHeight: "60dvh" }}>
        {weeks.map(({ label, count }, i) => {
          const done = count >= goal;
          const text = goal > 1 ? `${count} z ${goal}` : `${count} ${workoutsWord(count)}`;
          return (
            <li key={label} className="rounded-xl px-3.5 py-3" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border)" }}>
              <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <span className="font-semibold" style={{ color: "var(--gg-text)" }}>
                  {label}
                  {i === 0 && <span className="font-normal text-[12px]" style={{ color: "var(--gg-text-muted)" }}> · ten tydzień</span>}
                </span>
                <span className="font-bold num-tabular shrink-0" style={{ color: done ? "var(--gg-a2)" : "var(--gg-text-sub)" }}>
                  {text}{done && <span role="img" aria-label="cel osiągnięty"> ✓</span>}
                </span>
              </div>
              <div className="h-1.5 rounded-full mt-2 overflow-hidden" style={{ background: "var(--gg-surface3)" }}>
                <div className="h-full rounded-full" style={{ width: `${Math.min(count / goal, 1) * 100}%`, background: "var(--gg-a1)" }} />
              </div>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
