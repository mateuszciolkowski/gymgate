import { StyleSheet, View } from "react-native";
import { Button, Modal } from "@/ui";

/** "Zamień ćwiczenie": the other choices of the item's plan slot (#295). */
export function ExerciseSwapModal({
  isOpen,
  choices,
  onClose,
  onPick,
}: {
  isOpen: boolean;
  choices: Array<{ id: string; name: string }>;
  onClose: () => void;
  onPick: (exerciseId: string) => void;
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Zamień ćwiczenie">
      <View style={styles.swapList}>
        {choices.map((choice) => (
          <Button
            key={choice.id}
            variant="secondary"
            fullWidth
            testID={`item-swap-choice-${choice.id}`}
            onPress={() => {
              onClose();
              onPick(choice.id);
            }}
          >
            {choice.name}
          </Button>
        ))}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  swapList: { gap: 8 },
});
