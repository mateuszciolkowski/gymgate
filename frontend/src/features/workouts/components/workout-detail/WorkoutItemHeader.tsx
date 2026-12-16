import type { WorkoutItem } from "@/types";
import { MUSCLE_GROUPS } from "@/constants";
import { ExercisePhotoButton } from "@/features/exercises/components/ExercisePhotoButton";

interface WorkoutItemHeaderProps {
  item: WorkoutItem;
  exerciseNumber: number;
  isExpanded: boolean;
  canEdit: boolean;
  canSwap: boolean;
  /** The carry-over note from the previous session. */
  noteToDisplay?: string | null;
  onToggle: () => void;
  onOpenSwap: () => void;
  onDelete: () => void;
}

/** The exercise card's clickable header: number, name, muscle tags, carry-over note, photo, "Zamień", bin and chevron. */
export function WorkoutItemHeader({
  item,
  exerciseNumber,
  isExpanded,
  canEdit,
  canSwap,
  noteToDisplay,
  onToggle,
  onOpenSwap,
  onDelete,
}: WorkoutItemHeaderProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onToggle}
      onKeyDown={(e) => e.key === "Enter" && onToggle()}
      className="w-full text-left cursor-pointer transition-colors p-4 flex justify-between items-start"
    >
      <div className="flex-1 min-w-0 pr-2">
        <div className="flex items-center gap-2">
          <span
            className="text-label num-tabular font-bold px-1.5 py-0.5 rounded-lg"
            style={{ background: "var(--gg-surface2)", color: "var(--gg-text-sub)" }}
          >
            #{exerciseNumber}
          </span>
          <h3
            className="font-barlow font-bold text-[15px] truncate"
            style={{ color: "var(--gg-text)" }}
          >
            {item.exercise.name}
          </h3>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap mt-2">
          {item.exercise.muscleGroups.map((group) => {
            const mg = MUSCLE_GROUPS.find((m) => m.value === group);
            return (
              <span
                key={group}
                className="text-label font-semibold px-2 py-0.5 rounded-lg"
                style={{
                  color: "var(--gg-tag-text)",
                  background: "var(--gg-tag-bg)",
                }}
              >
                {mg?.label || group}
              </span>
            );
          })}
          <span className="text-label font-medium ml-1" style={{ color: "var(--gg-text-muted)" }}>
            · {item.sets.length} {item.sets.length === 1 ? "seria" : "serie"}
          </span>
        </div>

        {/* Carry-over note directly in header */}
        {noteToDisplay && (
          <div
            className="mt-2.5 flex items-start gap-1.5 px-2.5 py-1.5 rounded-lg text-label"
            style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border)" }}
          >
            <span className="shrink-0 font-bold" style={{ color: "var(--gg-a2)" }}>Uwaga:</span>
            <span className="italic truncate" style={{ color: "var(--gg-text-sub)" }}>
              "{noteToDisplay}"
            </span>
          </div>
        )}

      </div>

      <div className="flex items-center gap-2 shrink-0">
        <ExercisePhotoButton photos={item.exercise.photos} exerciseName={item.exercise.name} thumbnail />
        {canSwap && (
          <button
            onClick={(e) => { e.stopPropagation(); onOpenSwap(); }}
            className="hit-44 h-8 px-2.5 rounded-lg border-none cursor-pointer text-[12px] font-bold transition-colors"
            style={{ background: "var(--gg-surface2)", color: "var(--gg-a2)", minHeight: 32 }}
          >
            Zamień
          </button>
        )}
        {canEdit && (
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="hit-44 w-8 h-8 rounded-lg border-none cursor-pointer flex items-center justify-center transition-colors"
            style={{ background: "var(--gg-surface2)", color: "var(--gg-text-muted)", minHeight: 32 }}
            title="Usuń ćwiczenie"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14H6L5 6M10 11v6M14 11v6M9 6V4h6v2"/>
            </svg>
          </button>
        )}
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ background: "var(--gg-surface2)", color: "var(--gg-text-muted)" }}
        >
          <svg
            width="14" height="14" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            style={{
              transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
              transition: "transform 0.15s ease",
            }}
          >
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </div>
      </div>
    </div>
  );
}
