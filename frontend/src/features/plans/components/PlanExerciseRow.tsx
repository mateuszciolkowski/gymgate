import type { ReactNode } from "react";
import { DumbbellIcon } from "@/components/icons";
import { ExercisePhotoButton } from "@/features/exercises/components/ExercisePhotoButton";
import type { Exercise } from "@/types";

/** An exercise of a plan's day: photo, name and a line under it; the same on Plany and in the survey (ADR 117). */
export function PlanExerciseRow({ exercise, name, sub, first, mark, action, children }: {
  exercise: Pick<Exercise, "name" | "photos"> | undefined;
  name: string;
  sub: string;
  first: boolean;
  /** Beside the name, e.g. of a superset. */
  mark?: ReactNode;
  /** At the end of the row. */
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="min-h-[64px] py-2.5 flex items-center gap-3" style={first ? undefined : { borderTop: "1px solid var(--gg-border)" }}>
      {exercise?.photos?.length ? (
        <ExercisePhotoButton photos={exercise.photos} exerciseName={exercise.name} thumbnail size={44} />
      ) : (
        <span className="w-11 h-11 shrink-0 rounded-[10px] flex items-center justify-center" style={{ background: "var(--gg-surface2)", color: "var(--gg-text-muted)" }} aria-hidden="true">
          <DumbbellIcon className="w-5 h-5" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="text-[15px] leading-5 font-bold" style={{ color: "var(--gg-text)" }}>
          {name}
          {mark}
        </div>
        <div className="text-[13px] leading-[18px]" style={{ color: "var(--gg-text-sub)" }}>{sub}</div>
        {children}
      </div>
      {action}
    </li>
  );
}
