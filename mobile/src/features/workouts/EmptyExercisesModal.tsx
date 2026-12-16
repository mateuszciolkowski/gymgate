import { StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { fonts, useTheme } from "@/theme";
import { Button, Modal } from "@/ui";

interface Props {
  /** Names of the exercises without sets; null/empty keeps it closed. */
  names: string[] | null;
  onConfirm: () => void;
  onClose: () => void;
}

/** "Ćwiczenia bez serii" (#202, PWA EmptyExercisesModal): finishing a workout where only some exercises lack sets. */
export function EmptyExercisesModal({ names, onConfirm, onClose }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Modal isOpen={!!names && names.length > 0} onClose={onClose} title="Ćwiczenia bez serii">
      <Text style={[styles.lead, { color: c.textSub }]}>Te ćwiczenia nie mają żadnej serii. Usunąć je z treningu i zakończyć?</Text>
      <View testID="empty-exercises-list" style={styles.list}>
        {(names ?? []).map((name, i) => (
          <View key={`${i}-${name}`} style={[styles.row, { backgroundColor: c.surface2 }]}>
            <Text style={[styles.name, { color: c.text }]}>{name}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.buttons, { borderTopColor: c.border }]}>
        <Button testID="empty-exercises-confirm" onPress={onConfirm}>
          Usuń puste i zakończ
        </Button>
        <Button variant="secondary" testID="empty-exercises-back" onPress={onClose}>
          Wróć do treningu
        </Button>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  lead: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21, marginBottom: 12 },
  list: { gap: 6 },
  row: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  name: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 21 },
  buttons: { gap: 10, marginTop: 16, paddingTop: 12, borderTopWidth: 1 },
});
