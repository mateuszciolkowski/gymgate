import { useMemo, useState } from "react";
import { EmptyState, ScreenHeader } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import { useGymMachines } from "@/utils/gymMachines";
import { gymNamesById } from "@/utils/gymSearch";
import { useGyms } from "@/utils/gyms";
import { gymLabel, gymSetText, gymSetupResults, resultGyms } from "@/utils/gymResults";
import { homeGymId, isMachineExercise } from "@/utils/machineRatio";
import { GymChips } from "./GymChips";
import { useStatsUnit } from "@/utils/weightUnitStore";

const day = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" });

/**
 * "Ciężary na siłowniach" (#335, opened at the bottom of Ćwiczenia): pick a gym, see the exercises done there with the
 * last set and the best set; a machine exercise on named machines has one row per machine. Same as the app's GymWeightsScreen.
 */
export function GymWeightsScreen({ onBack, onOpenExercise }: { onBack: () => void; onOpenExercise?: (exerciseId: string) => void }) {
  const unit = useStatsUnit();
  const { workouts, exercises } = useData();
  const { user } = useAuth();
  const gyms = useGyms();
  const machines = useGymMachines();
  const gymNames = useMemo(() => gymNamesById(gyms), [gyms]);
  const machineNames = useMemo(() => Object.fromEntries(machines.map((m) => [m.id, m.name])), [machines]);
  const machineGym = useMemo(() => Object.fromEntries(machines.map((m) => [m.id, m.gymId])), [machines]);
  const equipment = useMemo(() => new Map(exercises.map((e) => [e.id, e.equipment])), [exercises]);
  const names = useMemo(() => new Map(exercises.map((e) => [e.id, e.name])), [exercises]);
  const results = useMemo(
    () => gymSetupResults(workouts, homeGymId(user?.defaultGymId ?? null, workouts), machineGym, (id) => isMachineExercise(equipment.get(id))),
    [workouts, user?.defaultGymId, machineGym, equipment],
  );
  const gymKeys = useMemo(() => resultGyms(results), [results]);
  const [picked, setPicked] = useState<string | null>(null);
  // The gym of the newest result until one is picked.
  const gym = picked !== null && gymKeys.includes(picked) ? picked : (gymKeys[0] ?? null);
  const rows = useMemo(
    () =>
      results
        .filter((r) => r.gym === gym && names.has(r.exerciseId))
        .sort((a, b) => names.get(a.exerciseId)!.localeCompare(names.get(b.exerciseId)!, "pl") || a.setup.localeCompare(b.setup)),
    [results, gym, names],
  );

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto wide:max-w-4xl wide:px-8 wide:pb-10">
      <ScreenHeader title="Ciężary na siłowniach" onBack={onBack} />
      {gym === null ? (
        <div className="gg-empty rounded-2xl p-6 text-center" style={{ background: "var(--gg-surface)", border: "1px dashed var(--gg-border-med)" }}>
          <EmptyState title="Tu zobaczysz swoje ciężary" description="Po pierwszym treningu pokażemy, ile dźwigasz na każdej siłowni i maszynie." />
        </div>
      ) : (
        <>
          {gymKeys.length > 1 && (
            <div className="mb-4">
              <GymChips gyms={gymKeys} names={gymNames} selected={gym} onSelect={(g) => setPicked(g)} all={false} testId="gym-weights-picker" />
            </div>
          )}
          <p className="m-0 mb-2 text-[12px] font-bold" style={{ color: "var(--gg-text-sub)" }}>{gymLabel(gym, gymNames)}</p>
          <div className="flex flex-col gap-2.5" data-testid="gym-weights-list">
            {rows.map((r) => (
              <button
                key={`${r.exerciseId}|${r.setup}`}
                type="button"
                data-testid={`gym-weights-row-${r.exerciseId}-${r.setup}`}
                onClick={() => onOpenExercise?.(r.exerciseId)}
                className="gg-card gg-look-card p-3.5 flex flex-col gap-0.5 text-left text-[13px] num-tabular cursor-pointer w-full"
                style={{ color: "var(--gg-text-sub)" }}
              >
                <span className="font-barlow font-bold text-[16px] leading-tight" style={{ color: "var(--gg-text)" }}>
                  {names.get(r.exerciseId)}
                  {r.machineId && machineNames[r.machineId] ? ` · ${machineNames[r.machineId]}` : ""}
                </span>
                <span>Ostatnio: <b style={{ color: "var(--gg-text)" }}>{gymSetText(r.last, unit)}</b> · {day(r.last.date)}</span>
                <span>Najlepsza seria: <b style={{ color: "var(--gg-a2)" }}>{gymSetText(r.best, unit)}</b> · {day(r.best.date)}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
