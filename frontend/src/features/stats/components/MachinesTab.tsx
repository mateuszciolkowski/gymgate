import { useMemo, useState } from "react";
import { MachineModal } from "@/features/machines/MachineModal";
import { MachineRow } from "@/features/machines/MachineRow";
import { gymLabel, gymSetText } from "@/utils/gymResults";
import type { RatioStatus } from "@/utils/machineRatio";
import type { exerciseMachines } from "@/utils/machineSetups";
import { machineByKey, type MyMachine } from "@/utils/myMachines";
import { workoutsWord } from "@/utils/plural";
import { useStatsUnit } from "@/utils/weightUnitStore";
import { weightText } from "@/utils/weightUnit";

type Compared = NonNullable<ReturnType<typeof exerciseMachines>>;

const STATUS: Record<RatioStatus, string> = {
  reference: "Tu ćwiczysz najczęściej",
  sure: "",
  rough: "Porównanie na razie przybliżone",
  unknown: "Za mało treningów, żeby porównać ciężary",
  usual: "Wyniki liczone razem z najczęstszą",
};

/** Exercise tab "Maszyny" (#304, ADR 165): the machines of the exercise by gym, with photos and what a weight means on each (app MachinesTab). */
export function MachinesTab({ exerciseId, machines, compared, gymNames }: { exerciseId: string; machines: MyMachine[]; compared: Compared | null; gymNames: Record<string, string> }) {
  const unit = useStatsUnit();
  const [open, setOpen] = useState<string | null>(null);
  const gyms = useMemo(() => [...new Set(machines.map((m) => m.gym))], [machines]);
  const cardOf = (m: MyMachine) => compared?.cards.find((c) => c.key === (m.ordinary ? `g:${m.gym}` : m.key));
  return (
    <div className="mb-6">
      {gyms.map((gym) => (
        <section key={gym} data-testid={`exercise-machines-${gym}`}>
          <h3 className="font-barlow font-bold text-[18px] leading-tight m-0 mt-4 mb-1" style={{ color: "var(--gg-text)" }}>{gymLabel(gym, gymNames)}</h3>
          <ul className="m-0 p-0 list-none">
            {machines.filter((m) => m.gym === gym).map((m) => {
              const last = m.exercises.find((e) => e.id === exerciseId)?.last;
              const card = cardOf(m);
              const note = card && (card.equivalence ? `${weightText(card.equivalence.reference, unit)} ${compared!.referencePlace} to tutaj ok. ${weightText(card.equivalence.here, unit)}` : STATUS[card.status]);
              return (
                <MachineRow key={m.key} machine={m} onClick={() => setOpen(m.key)}>
                  {last ? `Ostatnio ${gymSetText(last, unit)}` : "Jeszcze bez wyniku"}
                  {card && ` · ${card.sessions} ${workoutsWord(card.sessions)}`}
                  {note && <span className="block" data-testid={`machine-note-${m.key}`}>{note}</span>}
                </MachineRow>
              );
            })}
          </ul>
        </section>
      ))}
      <MachineModal machine={machineByKey(machines, open)} onClose={() => setOpen(null)} />
    </div>
  );
}
