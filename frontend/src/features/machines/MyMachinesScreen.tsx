import { useMemo, useState } from "react";
import { EmptyState, ScreenHeader } from "@/components/ui";
import { exercisesWord } from "@/utils/plural";
import { gymLabel, gymSetText } from "@/utils/gymResults";
import { gymNamesById } from "@/utils/gymSearch";
import { useGyms } from "@/utils/gyms";
import { machineByKey, type MyMachine } from "@/utils/myMachines";
import { useStatsUnit } from "@/utils/weightUnitStore";
import { MachineModal } from "./MachineModal";
import { MachineRow } from "./MachineRow";
import { useMyMachines } from "./useMyMachines";

const VIEWS = ["Siłownie", "Ćwiczenia"] as const;

/** "Moje maszyny" (#694, ADR 165): every machine with its photo and name, by gym or by exercise. Same as the app's MyMachinesScreen. */
export function MyMachinesScreen({ onBack }: { onBack: () => void }) {
  const { machines } = useMyMachines();
  const unit = useStatsUnit();
  const gyms = useGyms();
  const names = useMemo(() => gymNamesById(gyms), [gyms]);
  const [view, setView] = useState<(typeof VIEWS)[number]>("Siłownie");
  const [open, setOpen] = useState<string | null>(null);
  const byGym = useMemo(() => [...new Set(machines.map((m) => m.gym))], [machines]);
  const byExercise = useMemo(
    () => [...new Map(machines.flatMap((m) => m.exercises).map((e) => [e.id, e.name]))].sort((a, b) => a[1].localeCompare(b[1], "pl")),
    [machines],
  );
  const heading = (text: string) => <h2 className="font-barlow font-bold text-[18px] leading-tight m-0 mt-6 mb-1" style={{ color: "var(--gg-text)" }}>{text}</h2>;
  const underGym = (m: MyMachine) => {
    const [first] = m.exercises;
    const count = m.exercises.length;
    if (count > 1) return `${count} ${exercisesWord(count)}: ${m.exercises.map((e) => e.name).join(", ")}`;
    return first?.last ? `${m.many ? first.name : "Ostatnio"} ${gymSetText(first.last, unit)}` : "Jeszcze bez wyniku";
  };
  const group = (title: string, list: MyMachine[]) =>
    list.length > 0 && (
      <section>
        <h3 className="m-0 mt-3 text-[13px] font-semibold" style={{ color: "var(--gg-text-sub)" }}>{title}</h3>
        <ul className="m-0 p-0 list-none">
          {list.map((m) => <MachineRow key={m.key} machine={m} onClick={() => setOpen(m.key)}>{underGym(m)}</MachineRow>)}
        </ul>
      </section>
    );

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto wide:px-8 wide:pb-10">
      <ScreenHeader title="Moje maszyny" onBack={onBack} />
      {machines.length === 0 ? (
        <div className="gg-empty rounded-2xl p-6 text-center" style={{ background: "var(--gg-surface)", border: "1px dashed var(--gg-border-med)" }}>
          <EmptyState title="Tu zobaczysz swoje maszyny" description="Pojawią się same po treningu na maszynie albo wyciągu, na wybranej siłowni." />
        </div>
      ) : (
        <>
          <div role="group" aria-label="Układ listy" className="gg-tabs flex">
            {VIEWS.map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`flex-1 min-h-11 border-none bg-transparent cursor-pointer text-[14px] font-semibold gg-tab`}>
                {v}
              </button>
            ))}
          </div>
          {view === "Siłownie"
            ? byGym.map((gym) => {
                const here = machines.filter((m) => m.gym === gym);
                return (
                  <div key={gym} data-testid={`machines-gym-${gym}`}>
                    {heading(gymLabel(gym, names))}
                    {group("Do wielu ćwiczeń", here.filter((m) => m.many))}
                    {group("Do jednego ćwiczenia", here.filter((m) => !m.many))}
                  </div>
                );
              })
            : byExercise.map(([id, name]) => (
                <div key={id} data-testid={`machines-exercise-${id}`}>
                  {heading(name)}
                  <ul className="m-0 p-0 list-none">
                    {machines.filter((m) => m.exercises.some((e) => e.id === id)).map((m) => {
                      const last = m.exercises.find((e) => e.id === id)?.last;
                      const gym = gymLabel(m.gym, names);
                      const result = last ? gymSetText(last, unit) : "Jeszcze bez wyniku";
                      // A machine called like the exercise would repeat the heading.
                      return (
                        <MachineRow key={m.key} machine={m} title={m.name === name ? gym : m.name} onClick={() => setOpen(m.key)}>
                          {m.name === name ? result : `${gym} · ${result}`}
                        </MachineRow>
                      );
                    })}
                  </ul>
                </div>
              ))}
        </>
      )}
      <MachineModal machine={machineByKey(machines, open)} onClose={() => setOpen(null)} />
    </div>
  );
}
