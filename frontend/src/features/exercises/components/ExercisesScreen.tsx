import { memo } from "react";
import { Button } from "@/components/ui";
import { ExerciseList } from "./ExerciseList";
import { ThemedIcon } from "@/components/icons/ThemedIcon";

interface ExercisesScreenProps {
  onAddExercise: () => void;
  /** A tap on a card opens the exercise screen (history, chart, "Edytuj"). */
  onOpenExercise: (exerciseId: string) => void;
  /** Opens "Ciężary na siłowniach" (#335), the entry at the bottom of the list. */
  onOpenGymWeights?: () => void;
}

export const ExercisesScreen = memo(function ExercisesScreen({
  onAddExercise,
  onOpenExercise,
  onOpenGymWeights,
}: ExercisesScreenProps) {
  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1
            className="gg-screen-title font-barlow font-extrabold text-[30px] tracking-tight leading-none"
            style={{ color: "var(--gg-text)" }}
          >
            Ćwiczenia
          </h1>
        </div>

        <Button
          onClick={onAddExercise}
          icon={
            <ThemedIcon id="plus" size={15}>
              <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
            </ThemedIcon>
          }
        >
          Nowe ćwiczenie
        </Button>
      </div>

      {/* Exercise list */}
      <div className="-mx-5">
        <ExerciseList
          mode="manage"
          onSelectExercise={onOpenExercise}
          footer={
            onOpenGymWeights && (
              <button
                type="button"
                data-testid="open-gym-weights"
                onClick={onOpenGymWeights}
                className="gg-card gg-look-card p-4 flex items-center justify-between text-left cursor-pointer w-full"
              >
                <span>
                  <span className="block font-barlow font-bold text-[15px]" style={{ color: "var(--gg-text)" }}>Ciężary na siłowniach</span>
                  <span className="block text-[12px]" style={{ color: "var(--gg-text-muted)" }}>Co i ile podnosisz na każdej siłowni</span>
                </span>
                <span aria-hidden="true" style={{ color: "var(--gg-text-muted)" }}>›</span>
              </button>
            )
          }
        />
      </div>
    </div>
  );
});
