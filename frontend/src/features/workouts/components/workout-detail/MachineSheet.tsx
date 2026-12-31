import { useState, type ReactNode } from "react";
import { Button, IconButton, Modal } from "@/components/ui";
import { EditIcon } from "@/components/icons";
import { ChoiceModal } from "@/features/machines/MachineModal";
import { BrandField } from "@/features/machines/BrandField";
import { MachineNameField } from "@/features/machines/MachineNameField";
import { MachineThumb } from "@/features/machines/MachineThumb";
import { ReadyMachines } from "@/features/machines/ReadyMachines";
import { useReadyMachines } from "@/features/machines/useReadyMachines";
import { useMyMachines } from "@/features/machines/useMyMachines";
import { addGymMachine, updateGymMachine } from "@/utils/gymMachines";
import { brandedName, brandName, machineOfChoice, stationOf, type ReadyMachine, type StationExercise } from "@/utils/myMachines";
import { useSetItemMachine, WRITE_FAILED } from "./machineContext";
import { choiceName, sameWeightQuestion, setupUnitKey, type ItemMachineView, type MachineChoice } from "@/utils/machineSetups";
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

/** The last row of a machine list: opens the step that adds one. */
export function AddMachineButton({ gymId, testIdPrefix, onClick }: { gymId: string | null; testIdPrefix: string; onClick: () => void }) {
  if (!gymId) return <p className="m-0 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>Wybierz siłownię treningu, żeby dodać maszynę.</p>;
  return (
    <Button variant="ghost" fullWidth data-testid={`${testIdPrefix}-add`} onClick={onClick}>
      + Dodaj inną
    </Button>
  );
}

/** The step of its own that adds a machine (ADR 169): the name is there already, the brand is optional and may find the machine at another gym. */
export function NewMachine({ gymId, choices, exercise, testIdPrefix, onAdded }: { gymId: string; choices: MachineChoice[]; exercise: StationExercise; testIdPrefix: string; onAdded: (id: string) => void }) {
  /** Null until typed: a brand then names the machine. */
  const [typed, setTyped] = useState<string | null>(null);
  const [brand, setBrand] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { brands, names: gyms } = useReadyMachines(gymId, [exercise]);
  const station = stationOf(exercise);
  const taken = choices.map((c) => choiceName(choices, c));
  const maker = brandName(brand, brands);
  const name = typed ?? brandedName(station, maker, taken);
  const add = async (ready?: ReadyMachine) => {
    setBusy(true);
    setError(null);
    try {
      const machine = await addGymMachine(ready ? { ...copyOf(ready), gymId, station: ready.station ?? station } : { gymId, name, station, ...(maker && { brand: maker }) });
      onAdded(machine.id);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };
  return (
    <form className="flex flex-col gap-4 pt-2" onSubmit={(e) => { e.preventDefault(); void add(); }}>
      <MachineNameField label="Nazwa" value={name} station={station} taken={taken} ideas={false} onChange={setTyped} testId={`${testIdPrefix}-name`} />
      <BrandField gymId={gymId} exercise={exercise} value={brand} onChange={setBrand} used={brands} names={gyms} disabled={busy} onPick={(r) => void add(r)} />
      <Button type="submit" disabled={busy || !name.trim()} data-testid={`${testIdPrefix}-add-save`}>Dodaj</Button>
      {error && <p role="alert" className="m-0 text-[13px]" style={{ color: "var(--gg-error)" }}>{error}</p>}
    </form>
  );
}

/** What a user's machine takes over from a ready one. */
const copyOf = (r: ReadyMachine) => ({ name: r.name, exerciseIds: r.exerciseIds, brand: r.brand, sharedId: r.id, thumb: r.thumb });

/**
 * Ready machines of the gym (ADR 167, 168). One picked names the ordinary machine, so a gym with one machine keeps one; it takes
 * the place of a ready one nobody trained on yet, else it is one more machine. `onPicked`: the machine of the item.
 */
export function ReadyChoices({ gymId, view, exercise, onPicked }: { gymId: string; view: Pick<ItemMachineView, "choices">; exercise: StationExercise; onPicked: (gymMachineId: string | null) => void }) {
  const ready = useReadyMachines(gymId, [exercise]);
  const { machines, rows } = useMyMachines();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const usual = view.choices.find((c) => c.gymMachineId === null);
  const pick = async (r: ReadyMachine) => {
    const replaced = rows.find((m) => m.id === usual?.rowId && m.sharedId);
    const trained = !!usual && machineOfChoice(machines, usual, gymId, exercise).exercises.some((e) => e.last);
    const ordinary = !!usual && !usual.rowId;
    const taken = copyOf(r);
    setBusy(true);
    setError(null);
    try {
      if (replaced && !trained) {
        await updateGymMachine(replaced.id, taken);
        onPicked(null);
      } else {
        const added = await addGymMachine({ gymId, station: r.station ?? stationOf(exercise), ...taken, ...(ordinary && { ordinary }) });
        onPicked(ordinary ? null : added.id);
      }
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };
  return (
    <>
      <ReadyMachines {...ready} gymId={gymId} disabled={busy} onPick={(r) => void pick(r)} />
      {error && <p role="alert" className="m-0 text-[13px]" style={{ color: "var(--gg-error)" }}>{error}</p>}
    </>
  );
}

/** "Na której maszynie?" (#304, ADR 165): the machines of this exercise at the gym with photos; the pencil opens one to name it, add a photo or delete it. */
export function MachineSheet({ isOpen, onClose, itemId, view, exercise }: { isOpen: boolean; onClose: () => void; itemId: string; view: ItemMachineView; exercise: StationExercise }) {
  const thereUnit = useWeightUnit(setupUnitKey(exercise.id, view.reference));
  const setMachine = useSetItemMachine(itemId);
  const [editing, setEditing] = useState<MachineChoice | null>(null);
  const [adding, setAdding] = useState(false);
  const close = () => {
    setAdding(false);
    onClose();
  };
  const pick = (choice: MachineChoice) => {
    if (choice.key !== view.setup) setMachine({ gymMachineId: choice.gymMachineId, usualRatio: false });
    onClose();
  };
  if (isOpen && editing && view.gymId) return <ChoiceModal choice={editing} gymId={view.gymId} exercise={exercise} onClose={() => setEditing(null)} />;
  if (adding && view.gymId) {
    const added = (id: string) => {
      setMachine({ gymMachineId: id, usualRatio: false });
      close();
    };
    return (
      <Modal isOpen={isOpen} onClose={close} onBack={() => setAdding(false)} title="Nowa maszyna" maxWidth="sm">
        <NewMachine gymId={view.gymId} choices={view.choices} exercise={exercise} testIdPrefix="machine" onAdded={added} />
      </Modal>
    );
  }
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Na której maszynie?" maxWidth="sm">
      <div className="flex flex-col gap-2">
        {view.choices.map((choice) => (
          <MachineRow key={choice.key} label={choiceName(view.choices, choice)} thumb={choice.thumb} selected={choice.key === view.setup} testId={`machine-choice-${choice.key}`} onClick={() => pick(choice)}>
            {view.gymId && (
              <IconButton label={`Nazwa i zdjęcie: ${choiceName(view.choices, choice)}`} variant="ghost" size={44} data-testid={`machine-edit-${choice.key}`} onClick={() => setEditing(choice)}>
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
        <AddMachineButton gymId={view.gymId} testIdPrefix="machine" onClick={() => setAdding(true)} />
      </div>
    </Modal>
  );
}
