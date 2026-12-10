import { Pressable, StyleSheet, Text, View } from "react-native";
import { fonts, useTheme } from "@/theme";
import { Icon } from "@/ui";

interface Props {
  isCompleted: boolean;
  editMode: boolean;
  onAddExercise: () => void;
  onFinish: () => void;
}

/** "Dodaj ćwiczenie" / "Zakończ trening" of an active workout, "Dodaj ćwiczenie" in edit mode of a completed one (PWA WorkoutActionBar). */
export function WorkoutActionBar({ isCompleted, editMode, onAddExercise, onFinish }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  if (!isCompleted) {
    return (
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          testID="add-exercise"
          onPress={onAddExercise}
          style={[
            styles.action,
            { backgroundColor: c.surface, borderColor: c.borderMed, borderWidth: 1 },
          ]}
        >
          <Icon name="plusLines" size={15} strokeWidth={2.5} color={c.text} />
          <Text style={[styles.actionText, { color: c.text }]}>Dodaj ćwiczenie</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          testID="finish-workout"
          onPress={onFinish}
          style={[styles.action, { backgroundColor: c.btnBg }]}
        >
          <Icon name="check" size={15} strokeWidth={2.5} color="#ffffff" />
          <Text style={[styles.actionText, { color: "#ffffff" }]}>Zakończ trening</Text>
        </Pressable>
      </View>
    );
  }
  if (!editMode) return null;
  return (
      <Pressable
        accessibilityRole="button"
        testID="add-exercise"
        onPress={onAddExercise}
        style={[
          styles.action,
          styles.addWide,
          { backgroundColor: c.surface, borderColor: c.borderMed, borderWidth: 1 },
        ]}
      >
        <Icon name="plusLines" size={15} strokeWidth={2.5} color={c.text} />
        <Text style={[styles.actionText, { color: c.text }]}>Dodaj ćwiczenie</Text>
      </Pressable>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", gap: 10, marginBottom: 16 },
  action: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  actionText: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  addWide: { flex: 0, alignSelf: "stretch", marginBottom: 16 },
});
