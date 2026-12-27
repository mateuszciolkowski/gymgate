import { Pressable, StyleSheet, Text, View } from "react-native";
import { TOUR_TOPICS } from "@/domain/tour";
import { fonts, useTheme } from "@/theme";
import { Modal } from "@/ui";
import { useRunTour } from "./useRunTour";

/** "Samouczek" (ADR 116, PWA TutorialModal): the tutorials to choose from; a chosen one closes the window and lights up its first button. */
export function TutorialModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const run = useRunTour();
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Samouczek" subtitle="Wybierz, co pokazać. Aplikacja zaznaczy kolejne przyciski." maxWidth="sm" scroll>
      <View>
        {TOUR_TOPICS.map((t, i) => (
          <Pressable
            key={t.id}
            accessibilityRole="button"
            testID={`tutorial-${t.id}`}
            onPress={() => {
              onClose();
              run(t.id);
            }}
            style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}
          >
            <Text style={[styles.label, { color: c.text }]}>{t.label}</Text>
            <Text style={[styles.desc, { color: c.textSub }]}>{t.desc}</Text>
          </Pressable>
        ))}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 56, paddingVertical: 10, justifyContent: "center" },
  label: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 20 },
  desc: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 20 },
});
