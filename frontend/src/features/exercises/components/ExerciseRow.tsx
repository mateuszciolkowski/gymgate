import { useId } from "react";
import type { Exercise, ExerciseStats } from "@/types";
import { DumbbellIcon } from "@/components/icons";
import { exerciseResult } from "@/utils/exerciseResult";
import { timedResult, type TimedStats } from "@/utils/timedSets";
import { bodyPartLabel, equipmentLabel } from "@/utils/muscles";
import { mainParts } from "../musclePick";
import { ExercisePhotoButton } from "./ExercisePhotoButton";
import { OwnExerciseIcon } from "./OwnExerciseIcon";
import { useStatsUnit } from "@/utils/weightUnitStore";

interface ExerciseRowProps {
  exercise: Exercise;
  stats?: ExerciseStats;
  /** Results in time (ADR 128), shown in place of `stats`. */
  times?: TimedStats;
  /** Not the first row of its card. */
  divided: boolean;
  onSelect?: (exerciseId: string) => void;
  /** The library beside a plan (ADR 095): a click adds the exercise, `note` takes the place of the result. */
  adds?: { note?: string };
  /** A line in the place of the result (admin panel, ADR 122). */
  note?: string;
}

/**
 * One line of the Ćwiczenia tab (ADR 078): photo, name, body part and equipment, the last result and the record. The
 * name is the button and covers the row; the photo lies over it with a button of its own.
 */
export function ExerciseRow({ exercise, stats, times, divided, onSelect, adds, note = adds?.note }: ExerciseRowProps) {
  const id = useId();
  const unit = useStatsUnit();
  const result = adds ? undefined : times ? timedResult(times, unit) : stats?.lastReps ? exerciseResult(stats, unit) : undefined;
  const about = [mainParts(exercise).map(bodyPartLabel).join(", "), exercise.equipment && equipmentLabel(exercise.equipment)].filter(Boolean).join(" · ");

  return (
    <div className="gg-row relative min-h-[66px] px-3 py-2.5 flex items-center gap-3" style={{ borderTop: divided ? "1px solid var(--gg-border)" : undefined }}>
      <div className="relative z-10 shrink-0 flex">
        {exercise.photos && exercise.photos.length > 0 ? (
          <ExercisePhotoButton photos={exercise.photos} exerciseName={exercise.name} thumbnail size={44} />
        ) : (
          <span className="w-11 h-11 rounded-[10px] flex items-center justify-center pointer-events-none" style={{ background: "var(--gg-surface2)", color: "var(--gg-text-muted)" }} aria-hidden="true">
            <DumbbellIcon className="w-5 h-5" />
          </span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="m-0 font-barlow font-bold text-[15px] leading-5" style={{ color: "var(--gg-text)" }}>
          <button
            type="button"
            aria-label={adds && `Dodaj: ${exercise.name}`}
            aria-describedby={`${id}-about ${id}-result`}
            onClick={() => onSelect?.(exercise.id)}
            className="gg-stretched p-0 border-none bg-transparent text-left cursor-pointer line-clamp-2"
            style={{ font: "inherit", color: "inherit" }}
          >
            <OwnExerciseIcon exercise={exercise} />
            {exercise.name}
          </button>
        </h3>
        <p id={`${id}-about`} className="m-0 text-[13px] leading-[18px] truncate" style={{ color: "var(--gg-text-muted)" }}>{about}</p>
        {note && <p id={`${id}-result`} className="m-0 text-[13px] leading-[18px] truncate num-tabular" style={{ color: "var(--gg-text-sub)" }}>{note}</p>}
      </div>
      {adds && (
        <span className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center" aria-hidden="true" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)", color: "var(--gg-a2)" }}>
          <svg className="gg-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </span>
      )}
      {result && (
        <div id={`${id}-result`} className="shrink-0 text-right num-tabular whitespace-nowrap">
          <p className="m-0 text-[15px] leading-5 font-bold" style={{ color: "var(--gg-text)" }}>{result.last}</p>
          {result.record && (
            <p className="m-0 text-[12px] leading-[18px]" style={{ color: result.isRecord ? "var(--gg-a2)" : "var(--gg-text-muted)" }}>
              {result.isRecord ? "to Twój rekord" : result.record}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
