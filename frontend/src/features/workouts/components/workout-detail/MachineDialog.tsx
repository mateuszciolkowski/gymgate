import { Button, Modal } from "@/components/ui";
import type { MachineDecision } from "@/utils/readySet";
import { useSetItemMachine } from "./machineContext";
import type { ItemMachineView } from "@/utils/machineSetups";
import { settableWeight, weightText, type WeightUnit } from "@/utils/weightUnit";
import { loadWeightStep } from "@/utils/progressionStore";

/** One full-width button with a small second line, like the machine entry of the "⋯" menu. */
function Choice({ label, sub, primary = false, testId, onClick }: { label: string; sub?: string; primary?: boolean; testId: string; onClick: () => void }) {
  return (
    <Button variant={primary ? "primary" : "secondary"} size="lg" fullWidth data-testid={testId} onClick={onClick}>
      <span className="flex flex-col items-center leading-tight">
        <span>{label}</span>
        {sub && <span className="text-[12px] font-medium opacity-70">{sub}</span>}
      </span>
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
  const text = known
    ? `Ostatnio: ${referenceLabel}, ${weightText(referenceWeight, "kg")}. Ta maszyna może mieć inne przełożenie.`
    : "Ta maszyna może mieć inne przełożenie niż zwykle.";
  const convert =
    hint.kind === "sure"
      ? { label: `Przelicz: ok. ${here(hint.weight)}`, sub: known ? `tyle co ${weightText(referenceWeight, "kg")} (${referenceLabel})` : undefined }
      : hint.kind === "rough"
        ? { label: `Przelicz: ok. ${here(hint.min).replace(` ${unit}`, "")}-${here(hint.max)}`, sub: undefined }
        : null;
  const usual = () => {
    setMachine({ gymMachineId: view.gymMachineId, usualRatio: true });
    onDecide("usual");
  };
  return (
    <Modal isOpen={isOpen} onClose={() => onDecide("self")} title="Inna maszyna niż ostatnio" maxWidth="sm">
      <p className="m-0 mb-3 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>{text}</p>
      <div className="flex flex-col gap-2.5">
        {convert && <Choice primary label={convert.label} sub={convert.sub} testId={`workout-item-machine-convert-${itemId}`} onClick={() => onDecide("convert")} />}
        {canUsual && (
          <Choice
            primary={!convert}
            label="Przełożenie jak zwykle"
            sub={known ? `zostaw ${here(referenceWeight)}` : undefined}
            testId={`workout-item-machine-usual-${itemId}`}
            onClick={usual}
          />
        )}
        <Choice label="Wpiszę inny ciężar" testId={`workout-item-machine-self-${itemId}`} onClick={() => onDecide("self")} />
      </div>
    </Modal>
  );
}

/** "Ta sama maszyna?" in place of the set buttons, the first time at another branch of a chain (ADR 155). */
export function ChainQuestion({ itemId, view, onDecide }: { itemId: string; view: ItemMachineView; onDecide: (decision: "usual" | "self") => void }) {
  const setMachine = useSetItemMachine(itemId);
  const same = () => {
    setMachine({ gymMachineId: view.gymMachineId, usualRatio: true });
    onDecide("usual");
  };
  return (
    <div data-testid={`workout-item-chain-${itemId}`} className="mt-3 rounded-xl p-4" style={{ background: "var(--gg-surface2)" }}>
      <h4 className="m-0 text-[15px] font-bold" style={{ color: "var(--gg-text)" }}>Ta sama maszyna?</h4>
      <p className="m-0 mt-1 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>{view.chain}: ostatnio {weightText(view.referenceWeight ?? 0, "kg")}</p>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <Button size="lg" onClick={same}>Tak</Button>
        <Button size="lg" variant="secondary" onClick={() => onDecide("self")}>Nie, inna</Button>
      </div>
    </div>
  );
}
