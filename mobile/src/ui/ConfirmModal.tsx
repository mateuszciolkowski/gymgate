import { StyleSheet, Text, View } from "react-native";
import { fonts, useTheme } from "@/theme";
import { Button } from "./Button";
import { Modal } from "./Modal";

interface ConfirmModalProps {
  title: string;
  /** The question; null keeps the dialog closed. */
  message: string | null;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}

/** Question before a delete that cannot be undone (#201, ADR 023, PWA ConfirmModal). */
export function ConfirmModal({ title, message, confirmLabel, onConfirm, onClose }: ConfirmModalProps) {
  const { theme } = useTheme();
  return (
    <Modal isOpen={message !== null} onClose={onClose} title={title} maxWidth="sm">
      <Text style={[styles.message, { color: theme.colors.textSub }]}>{message}</Text>
      <View style={styles.buttons}>
        <Button variant="danger" testID="confirm-yes" onPress={onConfirm}>
          {confirmLabel}
        </Button>
        <Button variant="secondary" testID="confirm-no" onPress={onClose}>
          Anuluj
        </Button>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  message: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
  buttons: { gap: 10, marginTop: 20 },
});
