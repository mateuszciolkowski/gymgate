import { StyleSheet, Text, View } from "react-native";
import { fonts, useTheme } from "@/theme";
import { Button, Modal } from "@/ui";

export const NEW_VERSION_QUESTION = "Nowa wersja zacznie się bez historii treningów. Poprzednie wersje zostaną w historii.";

/** "Utwórz nową wersję" confirmation (ADR 046); nothing is deleted, so the main button is not a danger one. */
export function NewVersionConfirm({ isOpen, onConfirm, onClose }: { isOpen: boolean; onConfirm: () => void; onClose: () => void }) {
  const { theme } = useTheme();
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Utwórz nową wersję" maxWidth="sm">
      <Text style={[styles.text, { color: theme.colors.textSub }]}>{NEW_VERSION_QUESTION}</Text>
      <View style={styles.buttons}>
        <Button fullWidth testID="new-version-confirm" onPress={onConfirm}>
          Utwórz nową wersję
        </Button>
        <Button variant="secondary" fullWidth testID="new-version-cancel" onPress={onClose}>
          Anuluj
        </Button>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
  buttons: { marginTop: 20, gap: 10 },
});
