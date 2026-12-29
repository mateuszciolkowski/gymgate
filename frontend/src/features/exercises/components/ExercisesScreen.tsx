import { memo } from "react";
import { Button } from "@/components/ui";
import { ExerciseList } from "./ExerciseList";
import { ThemedIcon } from "@/components/icons/ThemedIcon";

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
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto wide:max-w-3xl wide:px-8 wide:pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-4">
        <div>
          <h1
            className="gg-screen-title font-barlow font-extrabold text-[30px] tracking-tight leading-none"
            style={{ color: "var(--gg-text)" }}
          >
            Ćwiczenia
          </h1>
        </div>

        <Button
          variant="secondary"
          aria-label="Nowe ćwiczenie"
          data-tour="newex"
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
          {/* The narrowest phones have no room for both words beside the title. */}
          <span>Nowe<span className="max-[359px]:hidden"> ćwiczenie</span></span>
        </Button>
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
