import type { Exercise, ExerciseStats } from "@/types";
import { formatNumber } from "@/utils/numberFormat";
import { EquipmentBadge } from "./EquipmentBadge";
import { ExercisePhotoButton } from "./ExercisePhotoButton";
import { PartTags } from "./ExerciseMusclesInfo";
import { ThemedIcon } from "@/components/icons/ThemedIcon";

interface ExerciseItemProps {
  exercise: Exercise;
  mode: "select" | "manage";
  stats?: ExerciseStats;
  onSelect?: (exerciseId: string) => void;
}

export function ExerciseItem({ exercise, mode, stats, onSelect }: ExerciseItemProps) {
  const creatorId = exercise.creator?.id ?? exercise.creatorUserId;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={exercise.name}
      // The photo modal is a portal: its clicks and keys bubble here through React without being inside the card.
      onClick={(e) => { if (e.currentTarget.contains(e.target as Node)) onSelect?.(exercise.id); }}
      onKeyDown={(e) => {
        // Keys from the nested photo button or the modal are theirs, not the card's.
        if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
        e.preventDefault();
        onSelect?.(exercise.id);
      }}
      className="gg-card gg-band transition-all duration-150 p-4"
      style={{
        background: "var(--gg-surface)",
        border: "var(--gg-card-border-width) solid var(--gg-border)",
        boxShadow: "var(--gg-shadow)",
        cursor: "pointer",
      }}
    >
      <div className="flex justify-between items-start mb-2">
        <div className="flex-1 min-w-0">
        <h3
          className="font-barlow font-bold text-[15px] leading-snug"
          style={{ color: "var(--gg-text)" }}
        >
          {creatorId != null && creatorId !== "1" && (
            <svg className="gg-icon"
              width="13" height="13" viewBox="0 0 24 24" fill="none"
              stroke="var(--gg-a2)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
              style={{ display: "inline", marginRight: 6, marginBottom: 2, verticalAlign: "middle" }}
            >
              <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
          )}
          {exercise.name}
        </h3>
        <EquipmentBadge equipment={exercise.equipment} />
        </div>
        <div className="flex gap-1.5 shrink-0 ml-2">
          <ExercisePhotoButton photos={exercise.photos} exerciseName={exercise.name} thumbnail size={44} />
          {mode === "select" ? (
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--gg-on-accent)]"
              style={{ background: "var(--gg-btn-bg)" }}
            >
              <ThemedIcon id="plus" size={14}>
                <svg className="gg-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19"/>
                  <line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
              </ThemedIcon>
            </div>
          ) : (
            <ThemedIcon id="chevronRight" size={14} className="self-center" style={{ color: "var(--gg-text-muted)" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gg-text-muted)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="gg-icon self-center">
                <polyline points="9 6 15 12 9 18"/>
              </svg>
            </ThemedIcon>
          )}
        </div>
      </div>

      {/* Main body parts */}
      <div className="mb-2"><PartTags exercise={exercise} /></div>

      {exercise.description && (
        <p className="text-[12px] mb-2 line-clamp-2 leading-relaxed" style={{ color: "var(--gg-text-muted)" }}>
          {exercise.description}
        </p>
      )}

      {stats && (
        <div
          className="flex items-center gap-3 rounded-xl px-3 py-2 mt-2 num-tabular text-[12px]"
          style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border)" }}
        >
          <span style={{ color: "var(--gg-text-muted)" }}>
            Ostatnio: <strong style={{ color: "var(--gg-text)" }}>{formatNumber(stats.lastWeight)} kg × {stats.lastReps}</strong>
          </span>
          <div className="w-[1px] h-3" style={{ background: "var(--gg-border)" }} />
          <span style={{ color: "var(--gg-text-muted)" }}>
            Rekord: <strong style={{ color: "var(--gg-a2)" }}>{formatNumber(stats.maxWeight)} kg × {stats.maxWeightReps}</strong>
          </span>
        </div>
      )}
    </div>
  );
}
