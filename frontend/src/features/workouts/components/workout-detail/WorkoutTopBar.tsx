import { IconButton } from "@/components/ui";
import { fmtDate } from "./formatters";
import { ThemedIcon } from "@/components/icons/ThemedIcon";

interface WorkoutTopBarProps {
  workoutName: string | null | undefined;
  workoutDate: string;
  isEditMode: boolean;
  /** Absent beside the history on a computer, where there is nothing to go back to. */
  onBack?: () => void;
  /** Toggles the edit mode of the whole workout (#721). */
  onToggleEditMode: () => void;
  onDelete: () => void;
}

/** Top of a finished workout: back button, title/date and the edit/delete actions (in progress: ActiveWorkoutBar). */
export function WorkoutTopBar({
  workoutName,
  workoutDate,
  isEditMode,
  onBack,
  onToggleEditMode,
  onDelete,
}: WorkoutTopBarProps) {
  const editLabel = isEditMode ? "Zakończ edycję" : "Edytuj trening";
  return (
    <div className="flex items-center justify-between gap-3 mb-4">
      <div className="flex items-center gap-2.5 min-w-0">
        {onBack && <IconButton label="Wróć" onClick={onBack} style={{ color: "var(--gg-text-sub)" }}>
          <ThemedIcon id="chevronLeft" size={18}>
            <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </ThemedIcon>
        </IconButton>}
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
        {/* One edit mode: details, notes, exercises and sets (#721). */}
        <IconButton
          label={editLabel}
          title={editLabel}
          variant={isEditMode ? "primary" : "secondary"}
          onClick={onToggleEditMode}
          style={isEditMode ? undefined : { color: "var(--gg-text-sub)" }}
        >
          {isEditMode ? (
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

        <IconButton label="Usuń trening" title="Usuń trening" onClick={onDelete} className="ml-2.5" style={{ color: "var(--gg-error)" }}>
          <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6l-1 14H6L5 6M10 11v6M14 11v6M9 6V4h6v2"/>
          </svg>
        </IconButton>
      </div>
    </div>
  );
}
