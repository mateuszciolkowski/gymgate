import type { RatioStatus } from "@/utils/machineRatio";
import type { exerciseMachines } from "@/utils/machineSetups";
import { useStatsUnit } from "@/utils/weightUnitStore";
import { weightText } from "@/utils/weightUnit";

const BADGE: Record<RatioStatus, string> = {
  reference: "Twoja zwykła",
  sure: "Przełożenie znane",
  rough: "Przełożenie wstępne",
  unknown: "Przełożenie jeszcze nieznane",
  usual: "Jak zwykle",
};

/** Exercise tab "Maszyny" (#304): one card per machine the exercise was done on (app MachinesTab). */
export function MachinesTab({ machines }: { machines: NonNullable<ReturnType<typeof exerciseMachines>> }) {
  const unit = useStatsUnit();
  const ref = machines.referenceLabel;
  return (
    <div className="flex flex-col gap-2.5 mb-6">
      {machines.cards.map((m) => (
        <div key={m.key} data-testid={`machine-card-${m.key}`} className="gg-card gg-look-card p-3.5 flex flex-col gap-1 text-[13px] num-tabular" style={{ color: "var(--gg-text-sub)" }}>
          <h3 className="m-0 font-barlow font-bold text-[17px] leading-tight" style={{ color: "var(--gg-text)" }}>{m.label}</h3>
          <span
            data-testid={`machine-badge-${m.key}`}
            className="gg-chip self-start rounded-full border px-2 text-[12px] font-bold leading-4"
            style={
              m.status === "reference"
                ? { color: "var(--gg-on-accent)", background: "var(--gg-a1)", borderColor: "var(--gg-a1)" }
                : { color: "var(--gg-text-sub)", borderColor: "var(--gg-border)" }
            }
          >
            {BADGE[m.status]}
          </span>
          {m.status !== "reference" && m.status !== "usual" && m.factor !== null && (
            <p className="m-0" style={{ color: "var(--gg-text)" }}>≈ {m.factor.toFixed(1).replace(".", ",")}× względem {ref}</p>
          )}
          <p className="m-0">Treningi: {m.sessions}</p>
          <p className="m-0">Ostatnio: {m.last}</p>
          <p className="m-0">Najlepszy szacowany 1RM: {weightText(m.best, unit)}</p>
          {m.equivalence && (
            <p className="m-0 font-bold" style={{ color: "var(--gg-a2)" }}>
              {weightText(m.equivalence.reference, unit)} na {ref} ≈ {weightText(m.equivalence.here, unit)} tutaj
            </p>
          )}
        </div>
      ))}
      <p className="m-0 px-2 text-[12px] text-center" style={{ color: "var(--gg-text-muted)" }}>
        Apka uczy się przełożenia z Twoich treningów: porównuje wyniki z tego samego okresu i bierze środkową wartość, więc jeden słabszy dzień nic nie psuje.
      </p>
    </div>
  );
}
