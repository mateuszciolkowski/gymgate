import { StyleSheet, Text, View } from "react-native";
import { setItemMachine } from "@/db/repositories";
import { bestMatchingSetup } from "@/domain/machineRatio";
import { useAction } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { guardWrite, Modal } from "@/ui";
import type { ItemMachineView } from "@/domain/machineSetups";
import type { StationExercise } from "@/domain/myMachines";
import { AddMachine, MachineRow } from "./MachineSheet";

/**
 * "To inna maszyna?" after a set far off the last session on this machine (#304). The setup whose factor explains
 * `currentValue` (best estimated 1RM of the item so far) goes first as "pasuje"; picking one moves the whole item.
 * `onPounds`: about 2.2 times more than last time, so the number was probably in pounds (ADR 085).
 */
export function WeightJumpSheet({ isOpen, onClose, itemId, view, exercise, currentValue, onPounds }: { isOpen: boolean; onClose: () => void; itemId: string; view: ItemMachineView; exercise: StationExercise; currentValue: number; onPounds?: () => void }) {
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
      <Text style={[styles.text, { color: theme.colors.textSub }]}>To inna maszyna?</Text>
      <View style={styles.list}>
        {onPounds ? <MachineRow label="Ta sama, ale to były funty (lb)" testID="jump-pounds" onPress={() => { onPounds(); onClose(); }} /> : null}
        <MachineRow label="Nie, ta sama" testID="jump-same" onPress={onClose} />
        {ordered.map((ch) => (
          <MachineRow key={ch.key} label={ch.label} thumb={ch.thumb} badge={ch.key === match ? "pasuje" : undefined} testID={`jump-choice-${ch.key}`} onPress={() => move(ch.gymMachineId)} />
        ))}
        <AddMachine view={view} exercise={exercise} testIDPrefix="jump" onAdded={move} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21, marginBottom: 12 },
  list: { gap: 8 },
});
