import { StyleSheet, Text, View } from "react-native";
import { setItemMachine } from "@/db/repositories";
import { bestMatchingSetup } from "@/domain/machineRatio";
import { useAction } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { guardWrite, Modal } from "@/ui";
import type { ItemMachineView } from "@/domain/machineSetups";
import { AddMachine, MachineRow } from "./MachineSheet";

/**
 * "Zmieniłeś maszynę?" after a set far off the last session on this machine (#304). The setup whose factor explains
 * `currentValue` (best estimated 1RM of the item so far) goes first as "pasuje"; picking one moves the whole item.
 */
export function WeightJumpSheet({ isOpen, onClose, itemId, view, currentValue }: { isOpen: boolean; onClose: () => void; itemId: string; view: ItemMachineView; currentValue: number }) {
  const act = useAction();
  const { theme } = useTheme();
  const others = view.choices.filter((ch) => ch.key !== view.setup);
  const match = view.referenceLevel === null ? null : bestMatchingSetup(currentValue, view.referenceLevel, view.ratios, others.map((ch) => ch.key));
  const ordered = [...others.filter((ch) => ch.key === match), ...others.filter((ch) => ch.key !== match)];
  const move = (gymMachineId: string | null) => {
    guardWrite(() => act((ctx) => setItemMachine(ctx, itemId, { gymMachineId, usualRatio: false })));
    onClose();
  };
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Ciężar mocno inny niż ostatnio" maxWidth="sm">
      <Text style={[styles.text, { color: theme.colors.textSub }]}>Zmieniłeś maszynę?</Text>
      <View style={styles.list}>
        <MachineRow label="Nie, ta sama" testID="jump-same" onPress={onClose} />
        {ordered.map((ch) => (
          <MachineRow key={ch.key} label={ch.label} badge={ch.key === match ? "pasuje" : undefined} testID={`jump-choice-${ch.key}`} onPress={() => move(ch.gymMachineId)} />
        ))}
        <AddMachine gymId={view.gymId} testIDPrefix="jump" onAdded={move} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21, marginBottom: 12 },
  list: { gap: 8 },
});
