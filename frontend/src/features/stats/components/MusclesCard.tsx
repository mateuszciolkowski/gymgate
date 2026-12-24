import { useMemo, useState } from "react";
import { MuscleMap, MusclesToggle } from "@/components/muscles/MuscleMap";
import { useWide } from "@/hooks/useWide";
import type { Workout } from "@/types/workout";
import { MUSCLE_PERIODS, recentMuscleLoad } from "@/utils/muscleLoad";

/** "Partie mięśni" button with the body map of the last 7 or 30 days (#239); nothing when no part was trained in 30 days. */
export function MusclesCard({ workouts }: { workouts: Workout[] }) {
  const loads = useMemo(() => MUSCLE_PERIODS.map((p) => recentMuscleLoad(workouts, new Date(), p.days)), [workouts]);
  const wide = useWide();
  const [index, setIndex] = useState(0);
  if (loads.every((l) => l.groups.length === 0)) return null;
  const load = loads[index];
  return (
    <MusclesToggle initiallyOpen={wide}>
      <div className="flex justify-center mb-4">
        <div className="gg-tabs gg-tabs-soft flex">
          {MUSCLE_PERIODS.map((p, i) => (
            <button
              key={p.days}
              type="button"
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className="gg-tab text-label font-bold px-3 py-1 cursor-pointer transition-all"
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
    </MusclesToggle>
  );
}
