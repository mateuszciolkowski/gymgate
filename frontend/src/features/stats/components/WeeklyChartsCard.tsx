import { useMemo, type CSSProperties } from "react";
import type { Workout } from "@/types/workout";
import { MUSCLE_WEEKS, weeklyMuscleSets } from "@/utils/weeklyCharts";

const muted = { color: "var(--gg-text-muted)" } as const;

/** Sets per primary muscle group over the last 4 weeks, plain bars (#343). */
export function WeeklyChartsCard({ workouts, now }: { workouts: Workout[]; now?: Date }) {
  const muscles = useMemo(() => weeklyMuscleSets(workouts, now ?? new Date()), [workouts, now]);
  const maxSets = muscles[0]?.sets ?? 0;

  return (
    <div data-testid="weekly-charts" className="gg-card gg-look-card p-4 mb-4">
      <div className="gg-section-label text-[13px] font-bold tracking-tight mb-3" style={{ color: "var(--gg-text)" }}>Partie z 4 tygodni</div>
      {muscles.length === 0 ? (
        <p className="m-0 py-4 text-[13px] text-center" style={muted}>Brak treningów w ostatnich {MUSCLE_WEEKS} tygodniach.</p>
      ) : (
        <ul className="list-none m-0 p-0 flex flex-col gap-2">
          {muscles.map((m, i) => (
            <li key={m.value} className="flex items-center gap-2 text-[12px]">
              <span className="w-32 wide:w-40 shrink-0 truncate" style={{ color: "var(--gg-text)" }}>{m.label}</span>
              <div className="flex-1 h-2 rounded-full" style={{ background: "var(--gg-surface2)" }}>
                <div className="gg-grow h-full rounded-full" style={{ width: `${(m.sets / maxSets) * 100}%`, background: "var(--gg-a2)", "--i": i } as CSSProperties} />
              </div>
              <span className="w-8 text-right font-bold num-tabular" style={{ color: "var(--gg-text)" }}>{m.sets}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="m-0 mt-2 text-label" style={muted}>Serie z ostatnich {MUSCLE_WEEKS} tygodni, liczone dla głównych partii ćwiczenia.</p>
    </div>
  );
}
