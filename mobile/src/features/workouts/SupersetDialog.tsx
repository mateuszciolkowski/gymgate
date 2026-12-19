import { Pressable, StyleSheet, Text, View } from "react-native";
import { fonts, typeScale, useTheme } from "@/theme";
import { Button, Modal } from "@/ui";

export interface SupersetChoice {
  id: string;
  name: string;
}

/**
 * "Superseria" (#341): what to pair `exerciseName` with. Exercises of the workout, exercises of its plan that are not
 * added yet (only with a plan), or a new one from the exercise picker.
 */
export function SupersetDialog({
  isOpen,
  exerciseName,
  inWorkout,
  fromPlan,
  planName,
  onPickWorkout,
  onPickPlan,
  onAddNew,
  onClose,
  onDismiss,
}: {
  isOpen: boolean;
  exerciseName: string;
  inWorkout: SupersetChoice[];
  /** Null without a plan; ids are exercise ids. */
  fromPlan: SupersetChoice[] | null;
  planName?: string;
  /** Called with an item id. */
  onPickWorkout: (itemId: string) => void;
  onPickPlan: (exerciseId: string) => void;
  onAddNew: () => void;
  onClose: () => void;
  onDismiss?: () => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const row = (choice: SupersetChoice, testID: string, onPress: () => void) => (
    <Pressable
      key={choice.id}
      accessibilityRole="button"
      testID={testID}
      onPress={onPress}
      style={[styles.choice, { backgroundColor: c.surface2, borderColor: c.border }]}
    >
      <Text numberOfLines={2} style={[styles.choiceText, { color: c.text }]}>
        {choice.name}
      </Text>
    </Pressable>
  );
  return (
    <Modal isOpen={isOpen} onClose={onClose} onDismiss={onDismiss} title="Superseria" maxWidth="sm">
      <View testID="superset-dialog" style={styles.body}>
        <Text style={[styles.question, { color: c.textSub }]}>{`Z czym połączyć ${exerciseName}?`}</Text>
        {inWorkout.length > 0 ? (
          <View style={styles.section}>
            <Text style={[styles.heading, { color: c.textMuted }]}>W tym treningu</Text>
            {inWorkout.map((x) => row(x, `superset-pick-workout-${x.id}`, () => onPickWorkout(x.id)))}
          </View>
        ) : null}
        {fromPlan && fromPlan.length > 0 ? (
          <View style={styles.section}>
            <Text style={[styles.heading, { color: c.textMuted }]}>{`Z planu ${planName ?? ""}`.trim()}</Text>
            {fromPlan.map((x) => row(x, `superset-pick-plan-${x.id}`, () => onPickPlan(x.id)))}
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          testID="superset-add-new"
          onPress={onAddNew}
          style={[styles.addNew, { borderColor: c.borderStrong }]}
        >
          <Text style={[styles.addNewText, { color: c.textSub }]}>+ Dodaj nowe ćwiczenie</Text>
        </Pressable>
        <Button fullWidth size="lg" variant="ghost" testID="superset-cancel" onPress={onClose}>
          Anuluj
        </Button>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12 },
  question: { fontFamily: fonts.dmSans[500], fontSize: 14, lineHeight: 21 },
  section: { gap: 6 },
  heading: { fontFamily: fonts.dmSans[700], fontSize: typeScale.label, lineHeight: 16.5 },
  choice: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  choiceText: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  addNew: { borderWidth: 1.5, borderStyle: "dashed", borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  addNewText: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
});
