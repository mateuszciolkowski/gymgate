import { IconButton } from "@/components/ui";
import { fmtDate } from "./formatters";
import { ThemedIcon } from "@/components/icons/ThemedIcon";

interface WorkoutTopBarProps {
  workoutName: string | null | undefined;
  workoutDate: string;
  isCompleted: boolean;
  isEditMode: boolean;
  onBack: () => void;
  /** Opens the details (name, gym, date, duration) modal. */
  onOpenDetails: () => void;
  /** Completed workouts only: toggles the exercise/set edit mode. */
  onToggleEditMode: () => void;
  onDelete: () => void;
}

/** Back button, title/date and the edit/delete actions of the workout screen. */
export function WorkoutTopBar({
  workoutName,
  workoutDate,
  isCompleted,
  isEditMode,
  onBack,
  onOpenDetails,
  onToggleEditMode,
  onDelete,
}: WorkoutTopBarProps) {
  const editLabel = isCompleted ? (isEditMode ? "Zakończ edycję ćwiczeń" : "Edytuj ćwiczenia") : "Edytuj szczegóły treningu";
  return (
    <div className="flex items-center justify-between gap-3 mb-4">
      <div className="flex items-center gap-2.5 min-w-0">
        <IconButton label="Wróć" onClick={onBack} style={{ color: "var(--gg-text-sub)" }}>
          <ThemedIcon id="chevronLeft" size={18}>
            <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </ThemedIcon>
        </IconButton>
        <div className="min-w-0">
          <h1 className="gg-screen-title text-[20px] sm:text-[22px] font-extrabold font-barlow tracking-tight leading-tight line-clamp-2 m-0" style={{ color: "var(--gg-text)" }}>
            {workoutName || "Trening"}
          </h1>
          <span className="text-[12px] font-medium" style={{ color: "var(--gg-text-muted)" }}>
            {fmtDate(workoutDate)}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {isCompleted && (
          <IconButton
            label="Edytuj szczegóły treningu"
            title="Edytuj szczegóły treningu"
            onClick={() => onOpenDetails()}
            style={{ color: "var(--gg-text-sub)" }}
          >
            <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2"/>
              <line x1="16" y1="2" x2="16" y2="6"/>
              <line x1="8" y1="2" x2="8" y2="6"/>
              <line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
          </IconButton>
        )}

        {/* Edit button: draft workouts already allow editing sets directly, so it opens
            the metadata modal; completed workouts toggle an edit mode for exercises/sets. */}
        <IconButton
          label={editLabel}
          title={editLabel}
          variant={isEditMode ? "primary" : "secondary"}
          onClick={() => (isCompleted ? onToggleEditMode() : onOpenDetails())}
          style={isEditMode ? undefined : { color: "var(--gg-text-sub)" }}
        >
          {isCompleted && isEditMode ? (
            <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          ) : (
            <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4z"/>
            </svg>
          )}
        </IconButton>

        <IconButton label="Usuń trening" title="Usuń trening" onClick={onDelete} style={{ color: "var(--gg-text-muted)" }}>
          <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6l-1 14H6L5 6M10 11v6M14 11v6M9 6V4h6v2"/>
          </svg>
        </IconButton>
      </div>
    </div>
  );
}
