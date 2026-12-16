import type { ReactNode } from "react";
import type { Exercise } from "@/types";
import { bodyPartLabel, bodyParts, exerciseMuscles, exercisePrimaryMuscles, muscleLabel } from "@/utils/muscles";
import { mainParts } from "../musclePick";
import { EquipmentBadge } from "./EquipmentBadge";

const muted = { color: "var(--gg-text-muted)" };

/** Filled tags with the body parts of the exercise's main muscles ("Nogi", "Pośladki"), on every card. */
export function PartTags({ exercise, children }: { exercise: Parameters<typeof mainParts>[0]; children?: ReactNode }) {
  return (
    <div className="flex gap-1.5 flex-wrap items-center">
      {mainParts(exercise).map((p) => (
        <span key={p} className="text-label font-semibold px-2 py-0.5" style={{ color: "var(--gg-tag-text)", background: "var(--gg-tag-bg)", borderRadius: "var(--gg-radius-sm)" }}>
          {bodyPartLabel(p)}
        </span>
      ))}
      {children}
    </div>
  );
}

function MuscleChips({ label, muscles, main, testId }: { label: string; muscles: string[]; main: boolean; testId: string }) {
  return (
    <div data-testid={testId} className="flex flex-col gap-1.5">
      <p className="text-label font-bold m-0" style={muted}>
        {label}
        {/* The general body parts first, so a beginner reads "Nogi" before the muscle names. */}
        <span style={{ color: "var(--gg-text)" }}> · {bodyParts(muscles).map(bodyPartLabel).join(", ")}</span>
      </p>
      <div className="flex flex-wrap gap-1.5">
        {muscles.map((m) => (
          <span
            key={m}
            className="text-[12px] font-semibold px-2 py-0.5"
            style={{
              borderRadius: "var(--gg-radius-sm)",
              ...(main
                ? { background: "color-mix(in srgb, var(--gg-a1) 15%, transparent)", color: "var(--gg-a2)" }
                : { background: "var(--gg-surface2)", color: "var(--gg-text-sub)" }),
            }}
          >
            {muscleLabel(m)}
          </span>
        ))}
      </div>
    </div>
  );
}

/** "Główne" and "Pomocnicze" detailed muscles as chips (ADR 029). */
export function ExerciseMuscles({ exercise }: { exercise: Exercise }) {
  const primary = exercisePrimaryMuscles(exercise);
  const secondary = exerciseMuscles(exercise).filter((m) => !primary.includes(m));
  return (
    <>
      <MuscleChips label="Główne" muscles={primary} main testId="exercise-main-groups" />
      {secondary.length > 0 && <MuscleChips label="Pomocnicze" muscles={secondary} main={false} testId="exercise-secondary-groups" />}
    </>
  );
}

/** A titled list of exercises to open ("Inne wersje", "Alternatywy"); nothing when empty. */
export function ExerciseLinks({ title, subtitle, exercises, onOpen }: { title: string; subtitle: string; exercises: Exercise[]; onOpen?: (exerciseId: string) => void }) {
  if (exercises.length === 0) return null;
  return (
    <section aria-label={title} className="mb-4">
      <h3 className="text-label font-bold m-0" style={{ color: "var(--gg-text)" }}>{title}</h3>
      <p className="text-[12px] m-0 mb-2" style={muted}>{subtitle}</p>
      <div className="flex flex-col gap-2">
        {exercises.map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => onOpen?.(v.id)}
            className="min-h-11 rounded-2xl px-3.5 py-2.5 text-left cursor-pointer flex flex-col"
            style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)", boxShadow: "var(--gg-shadow)", color: "var(--gg-text)" }}
          >
            <span className="font-barlow font-bold text-[15px]">{v.name}</span>
            <EquipmentBadge equipment={v.equipment} />
            <div className="mt-1.5"><PartTags exercise={v} /></div>
          </button>
        ))}
      </div>
    </section>
  );
}
