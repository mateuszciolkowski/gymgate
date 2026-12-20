import { Modal } from "@/components/ui";
import { bestMatchingSetup } from "@/utils/machineRatio";
import { useSetItemMachine } from "./machineContext";
import type { ItemMachineView } from "@/utils/machineSetups";
import { AddMachine, MachineRow } from "./MachineSheet";

/**
 * "Zmieniłeś maszynę?" after a set far off the last session on this machine (#304). The setup whose factor explains
 * `currentValue` (best estimated 1RM of the item so far) goes first as "pasuje"; picking one moves the whole item.
 */
export function WeightJumpSheet({ isOpen, onClose, itemId, view, currentValue }: { isOpen: boolean; onClose: () => void; itemId: string; view: ItemMachineView; currentValue: number }) {
  const setMachine = useSetItemMachine(itemId);
  const others = view.choices.filter((ch) => ch.key !== view.setup);
  const match = view.referenceLevel === null ? null : bestMatchingSetup(currentValue, view.referenceLevel, view.ratios, others.map((ch) => ch.key));
  const ordered = [...others.filter((ch) => ch.key === match), ...others.filter((ch) => ch.key !== match)];
  const move = (gymMachineId: string | null) => {
    setMachine({ gymMachineId, usualRatio: false });
    onClose();
  };
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Ciężar mocno inny niż ostatnio" maxWidth="sm">
      <p className="m-0 mb-3 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>Zmieniłeś maszynę?</p>
      <div className="flex flex-col gap-2">
        <MachineRow label="Nie, ta sama" testId="jump-same" onClick={onClose} />
        {ordered.map((ch) => (
          <MachineRow key={ch.key} label={ch.label} badge={ch.key === match ? "pasuje" : undefined} testId={`jump-choice-${ch.key}`} onClick={() => move(ch.gymMachineId)} />
        ))}
        <AddMachine gymId={view.gymId} testIdPrefix="jump" onAdded={move} />
      </div>
    </Modal>
  );
}
