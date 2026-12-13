import { useMemo, useState } from "react";
import { MuscleMap } from "@/components/muscles/MuscleMap";
import type { Workout } from "@/types/workout";
import { MUSCLE_PERIODS, recentMuscleLoad } from "@/utils/muscleLoad";

/** Body map of the last 7 or 30 days (#239); nothing when no part was trained in 30 days. */
export function MusclesCard({ workouts }: { workouts: Workout[] }) {
  const loads = useMemo(() => MUSCLE_PERIODS.map((p) => recentMuscleLoad(workouts, new Date(), p.days)), [workouts]);
  const [index, setIndex] = useState(0);
  if (loads.every((l) => l.groups.length === 0)) return null;
  const load = loads[index];
  return (
    <section
      data-testid="stats-muscles"
      className="rounded-2xl p-4 mb-6"
      style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)", boxShadow: "var(--gg-shadow)" }}
    >
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-[13px] font-bold tracking-tight m-0" style={{ color: "var(--gg-text)" }}>Partie mięśni</h2>
        <div className="flex p-0.5 rounded-xl" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border)" }}>
          {MUSCLE_PERIODS.map((p, i) => (
            <button
              key={p.days}
              type="button"
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className="text-[11px] font-bold px-3 py-1 rounded-lg border-none cursor-pointer transition-all"
              style={{
                background: i === index ? "var(--gg-surface)" : "transparent",
                color: i === index ? "var(--gg-text)" : "var(--gg-text-muted)",
                boxShadow: i === index ? "0 1px 4px rgba(0,0,0,0.3)" : "none",
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      {load.groups.length > 0 ? (
        <MuscleMap load={load} full={MUSCLE_PERIODS[index].full} />
      ) : (
        <p className="m-0 py-6 text-[13px] text-center" style={{ color: "var(--gg-text-muted)" }}>Brak treningów w ostatnich 7 dniach.</p>
      )}
    </section>
  );
}
