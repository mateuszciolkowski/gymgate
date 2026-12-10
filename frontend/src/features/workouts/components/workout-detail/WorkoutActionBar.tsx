interface WorkoutActionBarProps {
  isCompleted: boolean;
  isEditMode: boolean;
  onAddExercise: () => void;
  onComplete: () => void;
}

/** "Dodaj ćwiczenie" / "Zakończ trening" for an active workout, "Dodaj ćwiczenie" in edit mode of a completed one. */
export function WorkoutActionBar({ isCompleted, isEditMode, onAddExercise, onComplete }: WorkoutActionBarProps) {
  return (
    <>
      {!isCompleted && (
        <div className="grid grid-cols-2 gap-2.5 mb-4">
          <button
            onClick={() => onAddExercise()}
            className="py-3 px-3 rounded-xl font-bold text-[13px] sm:text-[14px] flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
            style={{
              background: "var(--gg-surface)",
              border: "1px solid var(--gg-border-med)",
              color: "var(--gg-text)",
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="20"/>
              <line x1="4" y1="12" x2="20" y2="12"/>
            </svg>
            <span>Dodaj ćwiczenie</span>
          </button>

          <button
            onClick={onComplete}
            className="py-3 px-3 rounded-xl font-bold text-[13px] sm:text-[14px] flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98] text-white shadow-sm"
            style={{
              background: "var(--gg-btn-bg)",
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12l5 5 9-9"/>
            </svg>
            <span>Zakończ trening</span>
          </button>
        </div>
      )}

      {isCompleted && isEditMode && (
        <button
          onClick={() => onAddExercise()}
          className="w-full mb-4 py-3 px-3 rounded-xl font-bold text-[13px] sm:text-[14px] flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
          style={{
            background: "var(--gg-surface)",
            border: "1px solid var(--gg-border-med)",
            color: "var(--gg-text)",
          }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="20"/>
            <line x1="4" y1="12" x2="20" y2="12"/>
          </svg>
          <span>Dodaj ćwiczenie</span>
        </button>
      )}
    </>
  );
}
