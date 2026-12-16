import { Button } from "@/components/ui";
import { formatNumber } from "@/utils/numberFormat";
import { useSetItemMachine, type ItemMachineView } from "./machineContext";

/** Weight help on a machine without own recent sessions (#304, spec "Hint"); no ratios or "przelicznik" in the copy. */
export function MachineHint({
  itemId,
  view,
  onFill,
  onDismiss,
}: {
  itemId: string;
  view: ItemMachineView & { hint: NonNullable<ItemMachineView["hint"]> };
  onFill: (weight: number) => void;
  onDismiss: () => void;
}) {
  const setMachine = useSetItemMachine(itemId);
  const { hint, referenceWeight, referenceLabel } = view;
  const text =
    hint.kind === "sure"
      ? `Na tej maszynie to ok. ${formatNumber(hint.weight)} kg — tyle co Twoje ${formatNumber(referenceWeight ?? 0)} kg na ${referenceLabel}.`
      : hint.kind === "rough"
        ? `Ta maszyna ma inne przełożenie. Spróbuj ok. ${formatNumber(hint.min)}–${formatNumber(hint.max)} kg i dobierz.`
        : "Ta maszyna może mieć inne przełożenie niż zwykle. Zacznij lżej i dobierz ciężar.";
  return (
    <div data-testid={`workout-item-machine-hint-${itemId}`} className="mb-3 px-3 py-2.5 rounded-xl flex flex-col gap-2" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-a1)" }}>
      <p className="m-0 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>{text}</p>
      {hint.kind === "sure" && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" data-testid={`workout-item-machine-fill-${itemId}`} onClick={() => onFill(hint.weight)}>
            {`Wpisz ${formatNumber(hint.weight)} kg`}
          </Button>
        </div>
      )}
      {hint.kind === "unknown" && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" data-testid={`workout-item-machine-usual-${itemId}`} onClick={() => setMachine({ gymMachineId: view.gymMachineId, usualRatio: true })}>
            Takie samo jak zwykle
          </Button>
          <Button size="sm" variant="ghost" data-testid={`workout-item-machine-other-${itemId}`} onClick={onDismiss}>
            Inne — dobiorę
          </Button>
        </div>
      )}
    </div>
  );
}
