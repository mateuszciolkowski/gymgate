import { Button, Modal } from "@/components/ui";
import type { MachineDecision } from "@/utils/readySet";
import { useSetItemMachine } from "./machineContext";
import { sameWeightQuestion, type ChainMachine, type ItemMachineView } from "@/utils/machineSetups";
import { settableWeight, weightText, type WeightUnit } from "@/utils/weightUnit";
import { loadWeightStep } from "@/utils/progressionStore";

/** One full-width answer. */
function Choice({ label, primary = false, testId, onClick }: { label: string; primary?: boolean; testId: string; onClick: () => void }) {
  return (
    <Button variant={primary ? "primary" : "secondary"} size="lg" fullWidth data-testid={testId} onClick={onClick}>
      {label}
    </Button>
  );
}

/**
 * "Inna maszyna niż ostatnio" (#333): asked once per item, right after an exercise with a weight hint was added.
 * Replaces the inline hint box (#304); closing the dialog counts as "Wpiszę inny ciężar".
 */
export function MachineDialog({
  itemId,
  view,
  isOpen,
  onDecide,
  unit,
}: {
  itemId: string;
  view: ItemMachineView & { hint: NonNullable<ItemMachineView["hint"]> };
  isOpen: boolean;
  onDecide: (decision: Exclude<MachineDecision, "pending">) => void;
  /** How this machine is measured (ADR 085); the last weight from the other machine stays in kg. */
  unit: WeightUnit;
}) {
  const setMachine = useSetItemMachine(itemId);
  const { hint, referenceWeight, referenceLabel, canUsual } = view;
  const here = (kg: number) => weightText(settableWeight(String(kg), unit, loadWeightStep()), unit);
  const known = referenceWeight !== null && referenceLabel !== "";
  const text = canUsual ? sameWeightQuestion(referenceLabel, known ? weightText(referenceWeight, "kg") : null) : "Na tej maszynie ten sam ciężar może być lżejszy albo cięższy.";
  const no = canUsual ? "Nie, przelicz na" : "Przelicz na";
  const convert =
    hint.kind === "sure"
      ? `${no} ok. ${here(hint.weight)}`
      : hint.kind === "rough"
        ? `${no} ok. ${here(hint.min).replace(` ${unit}`, "")}-${here(hint.max)}`
        : null;
  const usual = () => {
    setMachine({ gymMachineId: view.gymMachineId, usualRatio: true });
    onDecide("usual");
  };
  return (
    <Modal isOpen={isOpen} onClose={() => onDecide("self")} title="Inna maszyna niż ostatnio" maxWidth="sm">
      <p className="m-0 mb-3 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>{text}</p>
      <div className="flex flex-col gap-2.5">
        {convert && <Choice primary label={convert} testId={`workout-item-machine-convert-${itemId}`} onClick={() => onDecide("convert")} />}
        {canUsual && (
          <Choice
            primary={!convert}
            label="Tak, tak samo"
            testId={`workout-item-machine-usual-${itemId}`}
            onClick={usual}
          />
        )}
        <Choice label={canUsual ? "Nie, wpiszę inny ciężar" : "Wpiszę inny ciężar"} testId={`workout-item-machine-self-${itemId}`} onClick={() => onDecide("self")} />
      </div>
    </Modal>
  );
}

/** "Ta sama maszyna?" in place of the set buttons, the first time at another branch of a chain (ADR 155). */
export function ChainQuestion({ itemId, chain, onDecide }: { itemId: string; chain: ChainMachine; onDecide: (decision: "usual" | "self") => void }) {
  const setMachine = useSetItemMachine(itemId);
  const same = () => {
    setMachine(chain.same);
    onDecide("usual");
  };
  return (
    <div data-testid={`workout-item-chain-${itemId}`} className="mt-3 rounded-xl p-4" style={{ background: "var(--gg-surface2)" }}>
      <h4 className="m-0 text-[15px] font-bold" style={{ color: "var(--gg-text)" }}>Ta sama maszyna?</h4>
      <p className="m-0 mt-1 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>{chain.from}: ostatnio {weightText(chain.weight, "kg")}</p>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <Button size="lg" onClick={same}>Tak</Button>
        <Button size="lg" variant="secondary" onClick={() => onDecide("self")}>Nie, inna</Button>
      </div>
    </div>
  );
}
