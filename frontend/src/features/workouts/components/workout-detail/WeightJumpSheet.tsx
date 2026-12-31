import { useEffect, useState } from "react";
import { Modal } from "@/components/ui";
import { bestMatchingSetup } from "@/utils/machineRatio";
import { useSetItemMachine } from "./machineContext";
import { choiceName, type ItemMachineView } from "@/utils/machineSetups";
import type { StationExercise } from "@/utils/myMachines";
import { showToast } from "@/utils/toast";
import { AddMachineButton, MachineRow, NewMachine } from "./MachineSheet";

/**
 * "To inna maszyna?" after a set far off the last session on this machine (#304). The setup whose factor explains
 * `currentValue` (best estimated 1RM of the item so far) goes first as "pasuje"; picking one moves the whole item.
 * `onPounds`: about 2.2 times more than last time, so the number was probably in pounds (ADR 085).
 */
export function WeightJumpSheet({ isOpen, onClose, itemId, view, exercise, currentValue, onPounds }: { isOpen: boolean; onClose: () => void; itemId: string; view: ItemMachineView; exercise: StationExercise; currentValue: number; onPounds?: () => void }) {
  const setMachine = useSetItemMachine(itemId);
  const [adding, setAdding] = useState(false);
  // "Tak, tak samo" was wrong here: the weights differ, so the results are counted apart from now on (ADR 166).
  const apart = isOpen && view.usualRatio && !onPounds;
  useEffect(() => {
    if (!apart) return;
    const { gymMachineId } = view;
    setMachine({ gymMachineId, usualRatio: false });
    showToast("Ciężar jest tu inny, więc liczę tę maszynę osobno", { label: "Cofnij", onPress: () => setMachine({ gymMachineId, usualRatio: true }) });
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apart]);
  const others = view.choices.filter((ch) => ch.key !== view.setup);
  const match = view.referenceLevel === null ? null : bestMatchingSetup(currentValue, view.referenceLevel, view.ratios, others.map((ch) => ch.key));
  const ordered = [...others.filter((ch) => ch.key === match), ...others.filter((ch) => ch.key !== match)];
  const move = (gymMachineId: string | null) => {
    setMachine({ gymMachineId, usualRatio: false });
    onClose();
  };
  if (adding && view.gymId) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} onBack={() => setAdding(false)} title="Nowa maszyna" maxWidth="sm">
        <NewMachine gymId={view.gymId} choices={view.choices} exercise={exercise} testIdPrefix="jump" onAdded={move} />
      </Modal>
    );
  }
  return (
    <Modal isOpen={isOpen && !apart} onClose={onClose} title="Ciężar mocno inny niż ostatnio" maxWidth="sm">
      <p className="m-0 mb-3 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>To inna maszyna?</p>
      <div className="flex flex-col gap-2">
        {onPounds ? <MachineRow label="Ta sama, ale to były funty (lb)" testId="jump-pounds" onClick={() => { onPounds(); onClose(); }} /> : null}
        <MachineRow label="Nie, ta sama" testId="jump-same" onClick={onClose} />
        {ordered.map((ch) => (
          <MachineRow key={ch.key} label={choiceName(view.choices, ch)} thumb={ch.thumb} badge={ch.key === match ? "pasuje" : undefined} testId={`jump-choice-${ch.key}`} onClick={() => move(ch.gymMachineId)} />
        ))}
        <AddMachineButton gymId={view.gymId} testIdPrefix="jump" onClick={() => setAdding(true)} />
      </div>
    </Modal>
  );
}
