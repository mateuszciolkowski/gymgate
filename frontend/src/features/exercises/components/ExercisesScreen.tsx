import { memo } from "react";
import { ExerciseList } from "./ExerciseList";

interface ExercisesScreenProps {
  onAddExercise: () => void;
  /** A tap on a card opens the exercise screen (history, chart, "Edytuj"). */
  onOpenExercise: (exerciseId: string) => void;
}

export const ExercisesScreen = memo(function ExercisesScreen({
  onAddExercise,
  onOpenExercise,
}: ExercisesScreenProps) {
  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1
            className="font-barlow font-extrabold text-[30px] tracking-tight leading-none"
            style={{ color: "var(--gg-text)" }}
          >
            Ćwiczenia
          </h1>
        </div>

        <button
          onClick={onAddExercise}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-[13px] text-[var(--gg-on-accent)] border-none cursor-pointer transition-transform active:scale-95 shadow-sm"
          style={{ background: "var(--gg-btn-bg)" }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Nowe ćwiczenie
        </button>
      </div>

      {/* Exercise list */}
      <div className="-mx-5">
        <ExerciseList
          mode="manage"
          onSelectExercise={onOpenExercise}
        />
      </div>
    </div>
  );
});
