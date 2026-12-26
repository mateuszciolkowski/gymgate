import { StyleSheet, Text, View } from "react-native";
import { setItemMachine } from "@/db/repositories";
import type { MachineDecision } from "@/domain/readySet";
import { useAction } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Button, guardWrite, Modal } from "@/ui";
import type { ItemMachineView } from "@/domain/machineSetups";
import { settableWeight, weightText, type WeightUnit } from "@/domain/weightUnit";
import { loadWeightStep } from "@/features/settings/progressionStore";

/**
 * "Inna maszyna niż ostatnio" (#333, PWA MachineDialog): asked once per item, right after an exercise with a weight
 * hint was added. Replaces the inline hint box (#304); closing the dialog counts as "Wpiszę inny ciężar".
 */
export function MachineDialog({
  number,
  itemId,
  view,
  isOpen,
  onDecide,
  unit,
}: {
  number: number;
  itemId: string;
  view: ItemMachineView & { hint: NonNullable<ItemMachineView["hint"]> };
  isOpen: boolean;
  onDecide: (decision: Exclude<MachineDecision, "pending">) => void;
  /** How this machine is measured (ADR 085); the last weight from the other machine stays in kg. */
  unit: WeightUnit;
}) {
  const act = useAction();
  const { theme } = useTheme();
  const { hint, referenceWeight, referenceLabel, canUsual } = view;
  const here = (kg: number) => weightText(settableWeight(String(kg), unit, loadWeightStep()), unit);
  const known = referenceWeight !== null && referenceLabel !== "";
  const text = known
    ? `Ostatnio: ${referenceLabel}, ${weightText(referenceWeight, "kg")}. Ta maszyna może mieć inne przełożenie.`
    : "Ta maszyna może mieć inne przełożenie niż zwykle.";
  const two = (label: string, sub?: string) => (sub ? `${label}\n${sub}` : label);
  const convert =
    hint.kind === "sure"
      ? two(`Przelicz: ok. ${here(hint.weight)}`, known ? `tyle co ${weightText(referenceWeight, "kg")} (${referenceLabel})` : undefined)
      : hint.kind === "rough"
        ? `Przelicz: ok. ${here(hint.min).replace(` ${unit}`, "")}–${here(hint.max)}`
        : null;
  const usual = () => {
    guardWrite(() => act((ctx) => setItemMachine(ctx, itemId, { gymMachineId: view.gymMachineId, usualRatio: true })));
    onDecide("usual");
  };
  return (
    <Modal isOpen={isOpen} onClose={() => onDecide("self")} title="Inna maszyna niż ostatnio" maxWidth="sm">
      <Text style={[styles.text, { color: theme.colors.textSub }]}>{text}</Text>
      <View style={styles.list}>
        {convert ? (
          <Button fullWidth size="lg" testID={`item-machine-convert-${number}`} onPress={() => onDecide("convert")}>
            {convert}
          </Button>
        ) : null}
        {canUsual ? (
          <Button fullWidth size="lg" variant={convert ? "secondary" : "primary"} testID={`item-machine-usual-${number}`} onPress={usual}>
            {two("Przełożenie jak zwykle", known ? `zostaw ${here(referenceWeight)}` : undefined)}
          </Button>
        ) : null}
        <Button fullWidth size="lg" variant="secondary" testID={`item-machine-self-${number}`} onPress={() => onDecide("self")}>
          Wpiszę inny ciężar
        </Button>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21, marginBottom: 12 },
  list: { gap: 10 },
});
