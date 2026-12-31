import { useState, type ReactNode } from "react";
import { Button, IconButton, Modal } from "@/components/ui";
import { EditIcon } from "@/components/icons";
import { ChoiceModal } from "@/features/machines/MachineModal";
import { MachineNameField } from "@/features/machines/MachineNameField";
import { MachineThumb } from "@/features/machines/MachineThumb";
import { ReadyMachines } from "@/features/machines/ReadyMachines";
import { useReadyMachines } from "@/features/machines/useReadyMachines";
import { useMyMachines } from "@/features/machines/useMyMachines";
import { addGymMachine } from "@/utils/gymMachines";
import { isShared, machineOfChoice, stationOf, type ReadyMachine, type StationExercise } from "@/utils/myMachines";
import { useSetItemMachine, WRITE_FAILED } from "./machineContext";
import { sameWeightQuestion, setupUnitKey, type ItemMachineView, type MachineChoice } from "@/utils/machineSetups";
import { useWeightUnit } from "@/utils/weightUnitStore";
import { weightText } from "@/utils/weightUnit";

// Validation and server refusals carry a Polish message; anything else gets the generic one.
const errorText = (e: unknown) => (e instanceof Error && e.message && !(e instanceof TypeError) ? e.message : WRITE_FAILED);

/** One clickable row of a machine list: photo (null = none yet), label, tick for the current one, an optional badge ("pasuje") and extras. */
export function MachineRow({ label, thumb, selected = false, badge, testId, onClick, children }: { label: string; thumb?: string | null; selected?: boolean; badge?: string; testId?: string; onClick: () => void; children?: ReactNode }) {
  return (
    <div className="flex items-center rounded-xl pr-1" style={{ background: "var(--gg-surface2)", border: `1px solid ${selected ? "var(--gg-a1)" : "var(--gg-border)"}` }}>
      <button
        type="button"
        aria-pressed={selected}
        data-testid={testId}
        onClick={onClick}
        className="flex-1 min-w-0 flex items-center gap-2.5 min-h-12 px-3 py-2 text-left text-[14px] font-semibold bg-transparent border-none cursor-pointer"
        style={{ color: "var(--gg-text)" }}
      >
        {thumb !== undefined && <MachineThumb thumb={thumb} size={48} />}
        <span className="flex-1 min-w-0 break-words">{label}</span>
        {badge && (
          <span className="text-[12px] font-bold rounded-lg px-1.5 py-px" style={{ color: "var(--gg-a2)", border: "1px solid var(--gg-a1)" }}>
            {badge}
          </span>
        )}
        {selected && <span aria-hidden="true" style={{ color: "var(--gg-a2)" }}>✓</span>}
      </button>
      {children}
    </div>
  );
}

/** "+ Dodaj inną maszynę": its name, and a name for the one used so far when it has none, so the two can be told apart. */
export function AddMachine({ view, exercise, testIdPrefix, onAdded }: { view: Pick<ItemMachineView, "gymId" | "choices">; exercise: StationExercise; testIdPrefix: string; onAdded: (id: string) => void }) {
  const [name, setName] = useState<string | null>(null);
  const [old, setOld] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { gymId } = view;
  if (!gymId) return <p className="m-0 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>Wybierz siłownię treningu, żeby dodać maszynę.</p>;
  if (name === null) {
    return (
      <Button variant="ghost" fullWidth data-testid={`${testIdPrefix}-add`} onClick={() => setName("")}>
        + Dodaj inną maszynę
      </Button>
    );
  }
  const station = stationOf(exercise);
  const names = view.choices.map((c) => c.name);
  const oldUnnamed = view.choices.some((c) => c.gymMachineId === null && !c.rowId);
  const add = async () => {
    try {
      const machine = await addGymMachine({ gymId, name, station });
      if (oldUnnamed && old.trim()) await addGymMachine({ gymId, name: old, ordinary: true, station });
      onAdded(machine.id);
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <form className="flex flex-col gap-4 pt-2" onSubmit={(e) => { e.preventDefault(); void add(); }}>
      <MachineNameField autoFocus label="Nowa maszyna" value={name} station={station} taken={[...names, old]} onChange={setName} testId={`${testIdPrefix}-name`} />
      {oldUnnamed && <MachineNameField label="Ta, której używasz do tej pory (możesz pominąć)" value={old} station={station} taken={[...names, name]} onChange={setOld} testId={`${testIdPrefix}-old-name`} />}
      {isShared(station) && <p className="m-0 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>Nazwa będzie też przy innych ćwiczeniach na tym sprzęcie.</p>}
      <Button type="submit" disabled={!name.trim()} data-testid={`${testIdPrefix}-add-save`}>Dodaj</Button>
      {error && <p role="alert" className="m-0 text-[13px]" style={{ color: "var(--gg-error)" }}>{error}</p>}
    </form>
  );
}

/**
 * Ready machines of the gym (ADR 167). The first one picked names the ordinary machine, so a gym with one machine keeps
 * one; when there are results here already, the user says whether they come from it. `onPicked`: the machine of the item.
 */
export function ReadyChoices({ gymId, view, exercise, onPicked }: { gymId: string; view: Pick<ItemMachineView, "choices">; exercise: StationExercise; onPicked: (gymMachineId: string | null) => void }) {
  const ready = useReadyMachines(gymId, [exercise]);
  const { machines } = useMyMachines();
  const [asked, setAsked] = useState<ReadyMachine | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unnamed = view.choices.find((c) => c.gymMachineId === null && !c.rowId);
  const take = async (r: ReadyMachine, ordinary: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const added = await addGymMachine({ gymId, name: r.name, station: r.station ?? stationOf(exercise), exerciseIds: r.exerciseIds, sharedId: r.id, thumb: r.thumb, ...(ordinary && { ordinary }) });
      onPicked(ordinary ? null : added.id);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };
  const pick = (r: ReadyMachine) => {
    if (unnamed && machineOfChoice(machines, unnamed, gymId, exercise).exercises.some((e) => e.last)) setAsked(r);
    else void take(r, !!unnamed);
  };
  return (
    <>
      {asked ? (
        <div role="group" aria-labelledby="ready-same" className="mt-2 pt-4 border-t flex flex-col gap-2.5" style={{ borderColor: "var(--gg-border)" }}>
          <p id="ready-same" className="m-0 text-[14px] font-semibold" style={{ color: "var(--gg-text)" }}>{`Czy „${asked.name}” to maszyna, na której ćwiczysz tu do tej pory?`}</p>
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" fullWidth disabled={busy} data-testid="ready-same-yes" onClick={() => void take(asked, true)}>Tak</Button>
            <Button variant="secondary" fullWidth disabled={busy} data-testid="ready-same-no" onClick={() => void take(asked, false)}>Nie, to inna</Button>
          </div>
        </div>
      ) : (
        <ReadyMachines {...ready} disabled={busy} onPick={pick} />
      )}
      {error && <p role="alert" className="m-0 text-[13px]" style={{ color: "var(--gg-error)" }}>{error}</p>}
    </>
  );
}

/** "Na której maszynie?" (#304, ADR 165): the machines of this exercise at the gym with photos; the pencil opens one to name it, add a photo or delete it. */
export function MachineSheet({ isOpen, onClose, itemId, view, exercise }: { isOpen: boolean; onClose: () => void; itemId: string; view: ItemMachineView; exercise: StationExercise }) {
  const thereUnit = useWeightUnit(setupUnitKey(exercise.id, view.reference));
  const setMachine = useSetItemMachine(itemId);
  const [editing, setEditing] = useState<MachineChoice | null>(null);
  const pick = (choice: MachineChoice) => {
    if (choice.key !== view.setup) setMachine({ gymMachineId: choice.gymMachineId, usualRatio: false });
    onClose();
  };
  if (isOpen && editing && view.gymId) return <ChoiceModal choice={editing} gymId={view.gymId} exercise={exercise} onClose={() => setEditing(null)} />;
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Na której maszynie?" maxWidth="sm">
      <div className="flex flex-col gap-2">
        {view.choices.map((choice) => (
          <MachineRow key={choice.key} label={choice.label} thumb={choice.thumb} selected={choice.key === view.setup} testId={`machine-choice-${choice.key}`} onClick={() => pick(choice)}>
            {view.gymId && (
              <IconButton label={`Nazwa i zdjęcie: ${choice.label}`} variant="ghost" size={44} data-testid={`machine-edit-${choice.key}`} onClick={() => setEditing(choice)}>
                <EditIcon className="w-4 h-4" />
              </IconButton>
            )}
          </MachineRow>
        ))}
        {view.canUsual && (
          <div role="group" aria-labelledby="machine-same" className="mt-2 pt-4 border-t flex flex-col gap-2.5" style={{ borderColor: "var(--gg-border)" }}>
            <p id="machine-same" className="m-0 text-[14px] font-semibold" style={{ color: "var(--gg-text)" }}>
              {sameWeightQuestion(view.referencePlace, view.referenceWeight === null ? null : weightText(view.referenceWeight, thereUnit))}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {[true, false].map((same) => (
                <Button
                  key={String(same)}
                  variant="secondary"
                  fullWidth
                  aria-pressed={view.usualRatio === same}
                  data-testid={same ? "machine-same-yes" : "machine-same-no"}
                  style={view.usualRatio === same ? { borderColor: "var(--gg-a1)", color: "var(--gg-a2)" } : undefined}
                  onClick={() => view.usualRatio !== same && setMachine({ gymMachineId: view.gymMachineId, usualRatio: same })}
                >
                  {same ? "Tak" : "Nie"}
                </Button>
              ))}
            </div>
            <p data-testid="machine-same-hint" className="m-0 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
              {view.usualRatio ? "Wyniki z obu maszyn pokazujemy razem." : "Wyniki z tej maszyny pokazujemy osobno."}
            </p>
          </div>
        )}
        {view.gymId && (
          <ReadyChoices
            gymId={view.gymId}
            view={view}
            exercise={exercise}
            onPicked={(gymMachineId) => {
              setMachine({ gymMachineId, usualRatio: false });
              onClose();
            }}
          />
        )}
        <AddMachine
          view={view}
          exercise={exercise}
          testIdPrefix="machine"
          onAdded={(id) => {
            setMachine({ gymMachineId: id, usualRatio: false });
            onClose();
          }}
        />
      </div>
    </Modal>
  );
}
