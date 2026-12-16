import { useState } from "react";
import type { Exercise } from "@/types";
import { bodyPartLabel, bodyPartOf, bodyParts, exerciseMuscles, exercisePrimaryMuscles, muscleLabel } from "@/utils/muscles";
import { EquipmentBadge } from "./EquipmentBadge";

const muted = { color: "var(--gg-text-muted)" };

/** Body parts for a beginner, detailed muscles behind "Szczegóły" (ADR 029). */
export function ExerciseMuscles({ exercise }: { exercise: Exercise }) {
  const [details, setDetails] = useState(false);
  const all = exerciseMuscles(exercise);
  const primary = exercisePrimaryMuscles(exercise);
  const mainParts = bodyParts(primary);
  const helperParts = bodyParts(all.filter((m) => !primary.includes(m))).filter((p) => !mainParts.includes(p));
  return (
    <>
      <p data-testid="exercise-main-groups"><span style={muted}>Główne: </span>{mainParts.map(bodyPartLabel).join(", ")}</p>
      {helperParts.length > 0 && (
        <p data-testid="exercise-secondary-groups"><span style={muted}>Pomocnicze: </span>{helperParts.map(bodyPartLabel).join(", ")}</p>
      )}
      {details && (
        <ul data-testid="exercise-muscle-details" className="m-0 pl-0 list-none flex flex-col gap-0.5" style={{ color: "var(--gg-text-sub)" }}>
          {bodyParts(all).map((p) => (
            <li key={p}>
              <span style={muted}>{bodyPartLabel(p)}: </span>
              {all.filter((m) => bodyPartOf(m) === p).map((m) => muscleLabel(m) + (primary.includes(m) ? " (główny)" : "")).join(", ")}
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        aria-expanded={details}
        onClick={() => setDetails((d) => !d)}
        className="self-start -mx-1 px-1 min-h-11 rounded-lg border-none bg-transparent cursor-pointer text-[13px] font-bold"
        style={{ color: "var(--gg-a2)" }}
      >
        {details ? "Mniej" : "Szczegóły"}
      </button>
    </>
  );
}

/** "Inne wersje": the same movement on other equipment (same familyId); nothing when there are none. */
export function OtherVersions({ versions, onOpen }: { versions: Exercise[]; onOpen?: (exerciseId: string) => void }) {
  if (versions.length === 0) return null;
  return (
    <section aria-label="Inne wersje" className="mb-4">
      <h3 className="text-label font-bold mb-2" style={muted}>Inne wersje</h3>
      <div className="flex flex-col gap-2">
        {versions.map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => onOpen?.(v.id)}
            className="min-h-11 rounded-2xl px-3.5 py-2.5 text-left cursor-pointer font-barlow font-bold text-[15px]"
            style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)", boxShadow: "var(--gg-shadow)", color: "var(--gg-text)" }}
          >
            {v.name}
            <EquipmentBadge equipment={v.equipment} />
          </button>
        ))}
      </div>
    </section>
  );
}
