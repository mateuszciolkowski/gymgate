import { noDashes } from "@/utils/plainText";
import type { Exercise, ExerciseStats } from "@/types";
import { EquipmentBadge } from "./EquipmentBadge";
import { ExercisePhotoButton } from "./ExercisePhotoButton";
import { OwnExerciseIcon } from "./OwnExerciseIcon";
import { PartTags } from "./ExerciseMusclesInfo";
import { ThemedIcon } from "@/components/icons/ThemedIcon";
import { useStatsUnit } from "@/utils/weightUnitStore";
import { weightText } from "@/utils/weightUnit";
import { timeText, type TimedStats } from "@/utils/timedSets";

interface ExerciseItemProps {
  exercise: Exercise;
  stats?: ExerciseStats;
  /** Results in time (ADR 128), shown in place of `stats`. */
  times?: TimedStats;
  /** What was logged in the last workout ("60 kg × 8 × 3", #340); shown in place of the stats line. */
  summary?: string;
  onSelect?: (exerciseId: string) => void;
}

/** A card of the exercise picker; a tap picks it. The Ćwiczenia tab shows `ExerciseRow` (ADR 078). */
export function ExerciseItem({ exercise, stats, times, summary, onSelect }: ExerciseItemProps) {
  const unit = useStatsUnit();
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
      className="gg-card gg-look-card gg-band transition-all duration-150 p-4"
      style={{ cursor: "pointer" }}
    >
      <div className="flex justify-between items-start mb-2">
        <div className="flex-1 min-w-0">
        <h3
          className="font-barlow font-bold text-[15px] leading-snug"
          style={{ color: "var(--gg-text)" }}
        >
          <OwnExerciseIcon exercise={exercise} />
          {exercise.name}
        </h3>
        <EquipmentBadge equipment={exercise.equipment} />
        </div>
        <div className="flex gap-1.5 shrink-0 ml-2">
          <ExercisePhotoButton photos={exercise.photos} exerciseName={exercise.name} thumbnail size={44} />
          <div
            className="gg-icon-btn w-11 h-11 rounded-xl flex items-center justify-center text-[var(--gg-on-accent)]"
            style={{ background: "var(--gg-btn-bg)" }}
          >
            <ThemedIcon id="plus" size={22}>
              <svg className="gg-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
            </ThemedIcon>
          </div>
        </div>
      </div>

      {/* Main body parts */}
      <div className="mb-2"><PartTags exercise={exercise} /></div>

      {exercise.description && (
        <p className="text-[12px] mb-2 line-clamp-2 leading-relaxed" style={{ color: "var(--gg-text-muted)" }}>
          {noDashes(exercise.description)}
        </p>
      )}

      {summary ? (
        <div className="gg-record gg-look-row rounded-xl px-3 py-2 mt-2 num-tabular text-[12px]">
          <strong style={{ color: "var(--gg-text)" }}>{summary}</strong>
        </div>
      ) : (times || !!stats?.lastReps) && (
        <div
          className="gg-record gg-look-row flex items-center gap-3 rounded-xl px-3 py-2 mt-2 num-tabular text-[12px]"
        >
          <span style={{ color: "var(--gg-text-muted)" }}>
            Ostatnio: <strong style={{ color: "var(--gg-text)" }}>{times ? timeText(times.last, unit) : `${weightText(stats!.lastWeight, unit)} × ${stats!.lastReps}`}</strong>
          </span>
          <div className="w-[1px] h-3" style={{ background: "var(--gg-border)" }} />
          <span style={{ color: "var(--gg-text-muted)" }}>
            Rekord: <strong style={{ color: "var(--gg-a2)" }}>{times ? timeText(times.best, unit) : `${weightText(stats!.maxWeight, unit)} × ${stats!.maxWeightReps}`}</strong>
          </span>
        </div>
      )}
    </div>
  );
}
