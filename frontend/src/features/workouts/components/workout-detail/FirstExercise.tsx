import { useMemo } from "react";
import { RowChevron } from "@/components/icons";
import { useData } from "@/contexts/data";
import { PlanExerciseRow } from "@/features/plans/components/PlanExerciseRow";
import { byUse } from "@/utils/exerciseSearch";
import { bodyPartLabel, bodyPartOf, exercisePrimaryMuscles } from "@/utils/muscles";

/** An empty workout without a plan (ADR 141): the exercises done most often, or for a newcomer those most ready plans have, each added with one tap. */
export function FirstExercise({ lastSets, onAdd, onOpenAll }: { /** By exercise id. */ lastSets: ReadonlyMap<string, string>; onAdd: (exerciseId: string) => void; onOpenAll: () => void }) {
  const { exercises, stats, plans } = useData();
  const { usual, own } = useMemo(() => {
    const uses = new Map(stats.map((s) => [s.exerciseId, s.totalWorkouts]));
    const most = (counts: ReadonlyMap<string, number>) => exercises.filter((e) => counts.get(e.id)).sort(byUse(counts)).slice(0, 4);
    const own = most(uses);
    if (own.length > 0) return { usual: own, own: true };
    const planned = new Map<string, number>();
    for (const p of plans) if (p.creatorUserId === null) for (const i of p.items) planned.set(i.exerciseId, (planned.get(i.exerciseId) ?? 0) + 1);
    return { usual: most(planned), own: false };
  }, [exercises, stats, plans]);
  return (
    <section data-testid="first-exercise">
      <h2 className="font-barlow font-extrabold text-[22px] leading-tight m-0" style={{ color: "var(--gg-text)" }}>Od czego zaczynasz?</h2>
      <p className="text-[14px] m-0 mt-1 mb-3" style={{ color: "var(--gg-text-sub)" }}>
        {own ? "Ćwiczenia, które robisz najczęściej" : "Dodaj pierwsze ćwiczenie. Te są w większości planów."}
      </p>
      <div className="gg-card gg-look-card px-4">
        <ul className="list-none m-0 p-0">
          {usual.map((e, i) => {
            const last = lastSets.get(e.id)?.split(", ")[0];
            return (
              <PlanExerciseRow key={e.id} exercise={e} name={e.name} sub={last ? `Ostatnio ${last}` : [...new Set(exercisePrimaryMuscles(e).map((m) => bodyPartLabel(bodyPartOf(m))))].join(", ")} first={i === 0} action={
                <button type="button" aria-label={`Dodaj: ${e.name}`} onClick={() => onAdd(e.id)} className="hit-44 shrink-0 w-10 h-10 rounded-full border-none cursor-pointer flex items-center justify-center transition-transform active:scale-95" style={{ background: "var(--gg-surface3)", color: "var(--gg-text)" }}>
                  <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                </button>
              } />
            );
          })}
        </ul>
        <button type="button" onClick={onOpenAll} className="w-full min-h-14 flex items-center justify-between gap-3 text-left bg-transparent border-0 cursor-pointer p-0 text-[15px] font-bold" style={{ color: "var(--gg-text)", borderTop: usual.length > 0 ? "1px solid var(--gg-border)" : undefined }}>
          Wszystkie ćwiczenia
          <RowChevron />
        </button>
      </div>
    </section>
  );
}
