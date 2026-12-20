import { useState, type ReactNode } from "react";
import { isFormDirty } from "@/utils/formDirty";
import { Button, IconButton, Modal, TextField } from "@/components/ui";
import { EditIcon, TrashIcon } from "@/components/icons";
import { addGymMachine, deleteGymMachine, renameGymMachine } from "@/utils/gymMachines";
import { showToast } from "@/utils/toast";
import { useSetItemMachine, WRITE_FAILED } from "./machineContext";
import type { ItemMachineView, MachineChoice } from "@/utils/machineSetups";

// Validation and server refusals carry a Polish message; anything else gets the generic one.
const errorText = (e: unknown) => (e instanceof Error && e.message && !(e instanceof TypeError) ? e.message : WRITE_FAILED);

/** One clickable row of a machine list: label, tick for the current one, an optional badge ("pasuje") and extras. */
export function MachineRow({ label, selected = false, badge, testId, onClick, children }: { label: string; selected?: boolean; badge?: string; testId?: string; onClick: () => void; children?: ReactNode }) {
  return (
    <div className="flex items-center rounded-xl pr-1" style={{ background: "var(--gg-surface2)", border: `1px solid ${selected ? "var(--gg-a1)" : "var(--gg-border)"}` }}>
      <button
        type="button"
        aria-pressed={selected}
        data-testid={testId}
        onClick={onClick}
        className="flex-1 min-w-0 flex items-center gap-2 min-h-12 px-3.5 py-2.5 text-left text-[14px] font-semibold bg-transparent border-none cursor-pointer"
        style={{ color: "var(--gg-text)" }}
      >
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

/** "+ Dodaj maszynę": a name field saved as a machine of `gymId`; `onAdded` gets the new machine's id. */
export function AddMachine({ gymId, testIdPrefix, onAdded }: { gymId: string | null; testIdPrefix: string; onAdded: (id: string) => void }) {
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!gymId) return <p className="m-0 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>Wybierz siłownię treningu, żeby dodać maszynę.</p>;
  if (name === null) {
    return (
      <Button variant="ghost" fullWidth data-testid={`${testIdPrefix}-add`} onClick={() => setName("")}>
        + Dodaj maszynę
      </Button>
    );
  }
  const add = async () => {
    try {
      const machine = await addGymMachine({ gymId, name });
      setName(null);
      onAdded(machine.id);
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void add(); }}>
      <TextField autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="np. Brama szeroka" maxLength={40} invalid={!!error} data-testid={`${testIdPrefix}-name`} />
      <Button type="submit" disabled={!isFormDirty("", name)} data-testid={`${testIdPrefix}-add-save`}>Dodaj</Button>
      {error && <p className="m-0 text-[12px]" style={{ color: "var(--gg-error)" }}>{error}</p>}
    </form>
  );
}

/** "Zmień maszynę" (#304): standard machine and the user's machines of the gym, "same ratio as usual", add, rename, delete. */
export function MachineSheet({ isOpen, onClose, itemId, view }: { isOpen: boolean; onClose: () => void; itemId: string; view: ItemMachineView }) {
  const setMachine = useSetItemMachine(itemId);
  const [renaming, setRenaming] = useState<{ id: string; name: string; error?: string } | null>(null);
  const [deleting, setDeleting] = useState<MachineChoice | null>(null);
  const close = () => {
    setRenaming(null);
    setDeleting(null);
    onClose();
  };
  const pick = (choice: MachineChoice) => {
    if (choice.key !== view.setup) setMachine({ gymMachineId: choice.gymMachineId, usualRatio: false });
    close();
  };
  const rename = async () => {
    if (!renaming) return;
    try {
      await renameGymMachine(renaming.id, renaming.name);
      setRenaming(null);
    } catch (e) {
      setRenaming({ ...renaming, error: errorText(e) });
    }
  };
  const remove = (id: string) => {
    setDeleting(null);
    void deleteGymMachine(id).catch(() => showToast(WRITE_FAILED));
  };
  return (
    <Modal isOpen={isOpen} onClose={close} title="Na której maszynie?" maxWidth="sm">
      <div className="flex flex-col gap-2">
        {view.choices.map((choice) =>
          renaming?.id === choice.gymMachineId ? (
            <form key={choice.key} className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void rename(); }}>
              <TextField autoFocus value={renaming.name} onChange={(e) => setRenaming({ id: renaming.id, name: e.target.value })} maxLength={40} invalid={!!renaming.error} data-testid="machine-rename-name" />
              <Button type="submit" disabled={!isFormDirty(choice.name ?? "", renaming.name)} data-testid="machine-rename-save">Zapisz</Button>
              {renaming.error && <p className="m-0 text-[12px]" style={{ color: "var(--gg-error)" }}>{renaming.error}</p>}
            </form>
          ) : deleting?.key === choice.key ? (
            <div key={choice.key} className="flex flex-col gap-2.5 rounded-xl p-3" style={{ border: "1px solid var(--gg-border)" }}>
              <p className="m-0 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>{`Usunąć maszynę „${choice.name}”? Treningi na niej wrócą do standardowej.`}</p>
              <div className="flex gap-2">
                <Button variant="danger" data-testid="machine-delete-yes" onClick={() => remove(choice.gymMachineId!)}>Usuń</Button>
                <Button variant="secondary" onClick={() => setDeleting(null)}>Anuluj</Button>
              </div>
            </div>
          ) : (
            <MachineRow key={choice.key} label={choice.label} selected={choice.key === view.setup} testId={`machine-choice-${choice.key}`} onClick={() => pick(choice)}>
              {choice.gymMachineId && (
                <div className="flex gap-0.5">
                  <IconButton label="Zmień nazwę" variant="ghost" size={32} data-testid={`machine-rename-${choice.gymMachineId}`} onClick={() => setRenaming({ id: choice.gymMachineId!, name: choice.name ?? "" })}>
                    <EditIcon className="w-4 h-4" />
                  </IconButton>
                  <IconButton label="Usuń maszynę" variant="ghost" size={32} data-testid={`machine-delete-${choice.gymMachineId}`} onClick={() => setDeleting(choice)}>
                    <TrashIcon className="w-4 h-4" />
                  </IconButton>
                </div>
              )}
            </MachineRow>
          ),
        )}
        {view.canUsual && (
          <>
            <MachineRow
              label="Te same ciężary co na zwykłej maszynie"
              selected={view.usualRatio}
              testId="machine-usual"
              onClick={() => setMachine({ gymMachineId: view.gymMachineId, usualRatio: !view.usualRatio })}
            />
            <p data-testid="machine-usual-hint" className="m-0 -mt-1 px-1 text-[12px]" style={{ color: "var(--gg-text-muted)" }}>
              {view.usualRatio ? "Ciężary na tej maszynie liczą się 1:1 jak na zwykłej: serie trafiają do tej samej historii i trendu, bez pytania „Inna maszyna niż ostatnio”." : "Ta maszyna ma własną historię, a aplikacja sama wylicza przelicznik między maszynami."}
            </p>
          </>
        )}
        <AddMachine
          gymId={view.gymId}
          testIdPrefix="machine"
          onAdded={(id) => {
            setMachine({ gymMachineId: id, usualRatio: false });
            close();
          }}
        />
      </div>
    </Modal>
  );
}
