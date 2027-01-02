import { StyleSheet, Text, View } from "react-native";
import type { Workout } from "@/domain/types";
import { fonts, useTheme } from "@/theme";
import { Button, Modal } from "@/ui";

/** A start tapped while another workout runs (ADR 185, PWA RunningWorkoutDialog): back to it, or finish it and start the other. One without a set is deleted, not saved. */
export function RunningWorkoutDialog({ running, next, onBack, onSwitch, onClose }: {
  running: Workout;
  /** Name of the day that was tapped; null keeps the dialog closed. */
  next: string | null;
  onBack: () => void;
  onSwitch: () => void;
  onClose: () => void;
}) {
  const { theme } = useTheme();
  const name = running.workoutName;
  const empty = running.items.every((i) => i.sets.length === 0);
  return (
    <Modal isOpen={next !== null} onClose={onClose} title={name ? `Trwa trening ${name}` : "Trwa inny trening"} maxWidth="sm">
      {empty ? <Text style={[styles.text, { color: theme.colors.textSub }]}>Nie ma w nim jeszcze żadnej serii, więc po zakończeniu zniknie.</Text> : null}
      <View style={styles.buttons}>
        <Button testID="running-back" onPress={onBack}>{name ? `Wróć do ${name}` : "Wróć do treningu"}</Button>
        <Button variant="secondary" testID="running-switch" onPress={onSwitch}>{`Zakończ i zacznij ${next}`}</Button>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21, marginBottom: 16 },
  buttons: { gap: 10 },
});
