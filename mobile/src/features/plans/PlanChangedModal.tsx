import { StyleSheet, Text, View } from "react-native";
import { fonts, useTheme } from "@/theme";
import { Button, Modal } from "@/ui";

interface PlanChangedModalProps {
  /** The changed day (or one-day plan); null keeps the window closed. */
  name: string | null;
  onLoadNew: () => void;
  onSaveMine: () => void;
  /** Back to the edit, nothing saved or lost. */
  onClose: () => void;
}

/** Saving a plan day somebody changed since the edit started (ADR 182). */
export function PlanChangedModal({ name, onLoadNew, onSaveMine, onClose }: PlanChangedModalProps) {
  const { theme } = useTheme();
  return (
    <Modal isOpen={name !== null} onClose={onClose} title="Plan się zmienił" maxWidth="sm">
      <Text style={[styles.message, { color: theme.colors.textSub }]}>
        „{name}” zmienił w międzyczasie trener albo Ty na innym urządzeniu. Która wersja ma zostać?
      </Text>
      <View style={styles.buttons}>
        <Button testID="plan-changed-load" onPress={onLoadNew}>
          Wczytaj nową wersję
        </Button>
        <Button variant="secondary" testID="plan-changed-mine" onPress={onSaveMine}>
          Zapisz moją
        </Button>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  message: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
  buttons: { gap: 10, marginTop: 20 },
});
