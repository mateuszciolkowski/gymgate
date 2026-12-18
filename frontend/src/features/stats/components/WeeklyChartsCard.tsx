import { useMemo } from "react";
import type { Workout } from "@/types/workout";
import { formatTonnage, MUSCLE_WEEKS, VOLUME_WEEKS, weekStartLabel, weeklyMuscleSets, weeklyVolume } from "@/utils/weeklyCharts";

const muted = { color: "var(--gg-text-muted)" } as const;

/** Tonnage per week (12 weeks) and sets per primary muscle group (4 weeks), plain bars (#343). */
export function WeeklyChartsCard({ workouts, now }: { workouts: Workout[]; now?: Date }) {
  const { volume, muscles } = useMemo(() => {
    const at = now ?? new Date();
    return { volume: weeklyVolume(workouts, at), muscles: weeklyMuscleSets(workouts, at) };
  }, [workouts, now]);
  const maxKg = Math.max(...volume.map((w) => w.kg));
  const maxSets = muscles[0]?.sets ?? 0;
  const current = volume[volume.length - 1];

  return (
    <div data-testid="weekly-charts" className="gg-card gg-look-card p-4 mb-4">
      <div className="flex items-baseline justify-between mb-3">
        <div className="gg-section-label text-[13px] font-bold tracking-tight" style={{ color: "var(--gg-text)" }}>Objętość tygodniowa</div>
        <span className="text-label font-medium num-tabular" style={muted}>Ten tydzień: {formatTonnage(current.kg)}</span>
      </div>
      {maxKg === 0 ? (
        <p className="m-0 py-4 text-[13px] text-center" style={muted}>Brak treningów w ostatnich {VOLUME_WEEKS} tygodniach.</p>
      ) : (
        <>
          <div role="img" aria-label="Objętość w ostatnich 12 tygodniach" className="flex items-end gap-1 h-28">
            {volume.map((w) => (
              <div key={w.start} data-testid="volume-bar" title={`${weekStartLabel(w.start)}: ${formatTonnage(w.kg)}`} className="flex-1 flex items-end h-full">
                <div className="w-full rounded-t" style={{ height: `${Math.max((w.kg / maxKg) * 100, w.kg > 0 ? 3 : 0)}%`, background: "var(--gg-a2)", opacity: w === current ? 1 : 0.6 }} />
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-1 text-label num-tabular" style={muted}>
            <span>{weekStartLabel(volume[0].start)}</span>
            <span>{weekStartLabel(current.start)}</span>
          </div>
        </>
      )}

      <div className="gg-section-label text-[13px] font-bold tracking-tight mt-5 mb-3" style={{ color: "var(--gg-text)" }}>Partie w tygodniu</div>
      {muscles.length === 0 ? (
        <p className="m-0 py-4 text-[13px] text-center" style={muted}>Brak treningów w ostatnich {MUSCLE_WEEKS} tygodniach.</p>
      ) : (
        <ul className="list-none m-0 p-0 flex flex-col gap-2">
          {muscles.map((m) => (
            <li key={m.value} className="flex items-center gap-2 text-[12px]">
              <span className="w-28 shrink-0 truncate" style={{ color: "var(--gg-text)" }}>{m.label}</span>
              <div className="flex-1 h-2 rounded-full" style={{ background: "var(--gg-surface2)" }}>
                <div className="h-full rounded-full" style={{ width: `${(m.sets / maxSets) * 100}%`, background: "var(--gg-a2)" }} />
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
