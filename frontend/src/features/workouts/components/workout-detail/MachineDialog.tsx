import { Button, Modal } from "@/components/ui";
import { formatNumber } from "@/utils/numberFormat";
import type { MachineDecision } from "@/utils/readySet";
import { useSetItemMachine } from "./machineContext";
import type { ItemMachineView } from "@/utils/machineSetups";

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
 * Replaces the inline hint box (#304); closing the dialog counts as "Dobiorę sam".
 */
export function MachineDialog({
  itemId,
  view,
  isOpen,
  onDecide,
}: {
  itemId: string;
  view: ItemMachineView & { hint: NonNullable<ItemMachineView["hint"]> };
  isOpen: boolean;
  onDecide: (decision: Exclude<MachineDecision, "pending">) => void;
}) {
  const setMachine = useSetItemMachine(itemId);
  const { hint, referenceWeight, referenceLabel, canUsual } = view;
  const known = referenceWeight !== null && referenceLabel !== "";
  const text = known
    ? `Ostatnio: ${referenceLabel}, ${formatNumber(referenceWeight)} kg. Ta maszyna może mieć inne przełożenie.`
    : "Ta maszyna może mieć inne przełożenie niż zwykle.";
  const convert =
    hint.kind === "sure"
      ? { label: `Przelicz: ok. ${formatNumber(hint.weight)} kg`, sub: known ? `tyle co ${formatNumber(referenceWeight)} kg (${referenceLabel})` : undefined }
      : hint.kind === "rough"
        ? { label: `Przelicz: ok. ${formatNumber(hint.min)}–${formatNumber(hint.max)} kg`, sub: undefined }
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
            sub={known ? `zostaw ${formatNumber(referenceWeight)} kg` : undefined}
            testId={`workout-item-machine-usual-${itemId}`}
            onClick={usual}
          />
        )}
        <Choice label="Dobiorę sam" testId={`workout-item-machine-self-${itemId}`} onClick={() => onDecide("self")} />
      </div>
    </Modal>
  );
}
