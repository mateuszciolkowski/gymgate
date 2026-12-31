import { Button } from "@/components/ui";
import type { ItemMachine } from "@/contexts/data/useWorkoutExerciseActions";
import type { ChainMachine } from "@/utils/machineSetups";
import { weightText, type WeightUnit } from "@/utils/weightUnit";
import { useSetItemMachine } from "./machineContext";

/** One question about the machine inside the exercise card, answered once per item. */
function Question({ itemId, testId, title, text, no, same, even = false, onDecide }: { itemId: string; testId: string; title: string; text?: string; no: string; same: ItemMachine; /** Neither answer stands out. */ even?: boolean; onDecide: (decision: "usual" | "self") => void }) {
  const setMachine = useSetItemMachine(itemId);
  return (
    <div role="group" aria-label={title} data-testid={testId} className={`mt-3 rounded-xl p-4 ${even ? "mb-3.5" : ""}`} style={{ background: "var(--gg-surface2)" }}>
      <h4 className="m-0 text-[15px] font-bold" style={{ color: "var(--gg-text)" }}>{title}</h4>
      {text && <p className="m-0 mt-1 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>{text}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <Button
          size="lg"
          variant={even ? "secondary" : "primary"}
          onClick={() => {
            setMachine(same);
            onDecide("usual");
          }}
        >
          Tak
        </Button>
        <Button size="lg" variant="secondary" onClick={() => onDecide("self")}>{no}</Button>
      </div>
    </div>
  );
}

/** "Ta sama maszyna?" in place of the set buttons, the first time at another branch of a chain (ADR 155). `unit`: how the machine there is measured. */
export function ChainQuestion({ itemId, chain, unit, onDecide }: { itemId: string; chain: ChainMachine; unit: WeightUnit; onDecide: (decision: "usual" | "self") => void }) {
  return <Question itemId={itemId} testId={`workout-item-chain-${itemId}`} title="Ta sama maszyna?" text={`${chain.from}: ostatnio ${weightText(chain.weight, unit)}`} no="Nie, inna" same={chain.same} onDecide={onDecide} />;
}

/** Asked after the first sets on a new machine, when they were close to the usual ones (ADR 166); the next set does not wait for it. */
export function SameQuestion({ itemId, place, gymMachineId, onDecide }: { itemId: string; place: string; gymMachineId: string | null; onDecide: (decision: "usual" | "self") => void }) {
  return <Question itemId={itemId} testId={`workout-item-same-${itemId}`} title={`Jest tu tak samo ciężko jak ${place}?`} no="Nie" even same={{ gymMachineId, usualRatio: true }} onDecide={onDecide} />;
}
