import { Modal } from "@/components/ui";
import { MAX_WEEKLY_GOAL } from "@/utils/weeklyStreak";

interface WeeklyGoalModalProps {
  goal: number;
  onSave: (goal: number) => void;
  onClose: () => void;
}

const GOALS = Array.from({ length: MAX_WEEKLY_GOAL }, (_, i) => i + 1);

/** "Cel tygodniowy" (#222): workouts a week needs to count toward the streak. */
export function WeeklyGoalModal({ goal, onSave, onClose }: WeeklyGoalModalProps) {
  return (
    <Modal isOpen onClose={onClose} title="Cel tygodniowy" subtitle="Ile treningów w tygodniu liczy się do serii" maxWidth="md">
      <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Treningów w tygodniu">
        {GOALS.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={goal === n}
            onClick={() => onSave(n)}
            className="hit-44 py-3 text-[16px] font-bold border-none cursor-pointer rounded-xl transition-all num-tabular"
            style={{
              background: goal === n ? "var(--gg-a1)" : "var(--gg-surface2)",
              color: goal === n ? "#fff" : "var(--gg-text)",
            }}
          >
            {n}
          </button>
        ))}
      </div>
    </Modal>
  );
}
