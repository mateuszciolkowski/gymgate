import { formatNumber } from "@/utils/numberFormat";
import { gymLabel, gymSetText, type GymSetupResult } from "@/utils/gymResults";

const day = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" });
const text = (set: { weight: number; reps: number }) => gymSetText(set, formatNumber);

/**
 * "Na siłowniach" (#351): per gym, and per machine where the exercise was done on a named one ("Wyciąg 1"), the last
 * set and the best set. Shown even with one gym. Ignores the gym filter: it is the breakdown the filter picks from.
 */
export function ExerciseGymResults({ results, gymNames, machineNames }: { results: GymSetupResult[]; gymNames: Record<string, string>; machineNames: Record<string, string> }) {
  if (results.length === 0) return null;
  return (
    <section data-testid="exercise-gym-results" aria-label="Na siłowniach" className="mb-4">
      <h3 className="gg-section-label text-label font-bold m-0 mb-2" style={{ color: "var(--gg-text-sub)" }}>Na siłowniach</h3>
      <div className="flex flex-col gap-2.5">
        {results.map((r) => (
          <div key={r.setup} data-testid={`gym-result-${r.setup}`} className="gg-card gg-look-card p-3.5 flex flex-col gap-0.5 text-[13px] num-tabular" style={{ color: "var(--gg-text-sub)" }}>
            <p className="m-0 font-barlow font-bold text-[16px] leading-tight" style={{ color: "var(--gg-text)" }}>
              {gymLabel(r.gym, gymNames)}
              {r.machineId && machineNames[r.machineId] ? ` · ${machineNames[r.machineId]}` : ""}
            </p>
            <p className="m-0">Ostatnio: <span className="font-bold" style={{ color: "var(--gg-text)" }}>{text(r.last)}</span> · {day(r.last.date)}</p>
            <p className="m-0">Najlepsza seria: <span className="font-bold" style={{ color: "var(--gg-a2)" }}>{text(r.best)}</span> · {day(r.best.date)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
