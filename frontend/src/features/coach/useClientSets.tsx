import { useEffect, useState } from "react";
import { RepRangeModal } from "@/features/menu/components/RepRangeModal";
import type { PlanRowExtra } from "@/features/plans/components/PlanItemsEditor";
import { SetsButton } from "@/features/plans/components/SetsButton";
import type { Exercise } from "@/types";
import { personSets, personSetsChange } from "@/utils/personSets";
import { usualRepsById } from "@/utils/progression";
import type { PersonApi } from "./coachApi";
import { usePersonSettings } from "./usePersonSettings";

/**
 * Sets and repetitions on the rows of someone else's plan (D-231). They are that person's settings of the exercise
 * (ADR 174), not part of the plan, so they are saved at once and do not wait for the plan to be sent.
 */
export function useClientSets(api: PersonApi, clientId: string, exercises: Exercise[]) {
  const { settings, error, change, retry } = usePersonSettings(api, clientId);
  const [editing, setEditing] = useState<string | null>(null);
  // What they usually do moves the automatic range, as in their workout; without it the default shows.
  const [usual, setUsual] = useState<Map<string, number | undefined> | null>(null);
  useEffect(() => {
    let current = true;
    api.clientWorkouts(clientId).then(
      (workouts) => current && setUsual(usualRepsById(workouts)),
      () => current && setUsual(new Map()),
    );
    return () => {
      current = false;
    };
  }, [api, clientId]);
  const of = (id: string | null) => {
    const exercise = exercises.find((e) => e.id === id);
    return settings && usual && exercise ? { id: exercise.id, ...personSets(settings, exercise, usual.get(exercise.id)) } : null;
  };
  const open = of(editing);
  const rowExtra = (id: string): PlanRowExtra => {
    const row = of(id);
    return row ? { below: <SetsButton text={row.text} timed={row.timed} onClick={() => setEditing(id)} /> } : {};
  };
  const note = error ? (
    <p role="alert" className="m-0 mt-2 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
      Nie wczytano serii i powtórzeń.{" "}
      <button type="button" onClick={retry} className="hit-44 p-0 border-none bg-transparent cursor-pointer font-bold underline" style={{ color: "var(--gg-text)" }}>Spróbuj ponownie</button>
    </p>
  ) : (
    settings && <p className="m-0 mt-2 text-[13px]" style={{ color: "var(--gg-text-muted)" }}>Serie i powtórzenia zapisują się od razu, bez wysyłania planu.</p>
  );
  const window = settings && open && (
    <RepRangeModal
      initial={open.range}
      fallback={open.fallback}
      initialSets={open.sets}
      fallbackSets={open.defaultSets}
      suggests={open.suggests}
      timed={open.timed}
      measureLabel="Co zapisuje w serii"
      onSetTimed={(timed) => change({ exerciseTimed: { exerciseId: open.id, timed } })}
      onClose={() => setEditing(null)}
      onSave={(range, sets, suggests) => {
        const part = personSetsChange(settings, open.id, range, sets, suggests);
        if (part) change(part);
        setEditing(null);
      }}
    />
  );
  return { rowExtra, note, window };
}
