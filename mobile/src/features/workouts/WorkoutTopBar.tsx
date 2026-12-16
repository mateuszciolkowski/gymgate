import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { fmtDate } from "@/domain/formatters";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import { Icon } from "@/ui";

interface Props {
  workoutName: string | null | undefined;
  workoutDate: string;
  isCompleted: boolean;
  editMode: boolean;
  onBack: () => void;
  /** Opens the details (name, gym, date, duration) modal. */
  onOpenDetails: () => void;
  /** Completed workouts only: toggles the exercise/set edit mode. */
  onToggleEditMode: () => void;
  onDelete: () => void;
}

/** Back button, title/date and the edit/delete actions of the workout screen (PWA WorkoutTopBar). */
export function WorkoutTopBar({
  workoutName,
  workoutDate,
  isCompleted,
  editMode,
  onBack,
  onOpenDetails,
  onToggleEditMode,
  onDelete,
}: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View style={styles.topBar}>
      <View style={styles.topLeft}>
        <Pressable
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Wróć"
          testID="workout-back"
          onPress={onBack}
          style={[styles.iconButton, { backgroundColor: c.surface2 }]}
        >
          <Icon name="chevronLeft" size={18} strokeWidth={2.5} color={c.textSub} />
        </Pressable>
        <View style={styles.titles}>
          <Text
            numberOfLines={1}
            accessibilityRole="header"
            style={[styles.title, { color: c.text }]}
          >
            {workoutName || "Trening"}
          </Text>
          <Text style={[styles.date, { color: c.textMuted }]}>
            {fmtDate(workoutDate)}
          </Text>
        </View>
      </View>
      <View style={styles.topRight}>
        {isCompleted ? (
          <Pressable
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Edytuj szczegóły treningu"
            testID="workout-details"
            onPress={() => onOpenDetails()}
            style={[styles.iconButton, { backgroundColor: c.surface2 }]}
          >
            <Icon name="calendar" size={15} color={c.textSub} />
          </Pressable>
        ) : null}
        <Pressable
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={
            isCompleted
              ? editMode
                ? "Zakończ edycję ćwiczeń"
                : "Edytuj ćwiczenia"
              : "Edytuj szczegóły treningu"
          }
          testID="workout-edit"
          onPress={() => (isCompleted ? onToggleEditMode() : onOpenDetails())}
          style={[styles.iconButton, { backgroundColor: editMode ? c.a1 : c.surface2 }]}
        >
          <Icon
            name={isCompleted && editMode ? "check" : "pencil"}
            size={15}
            strokeWidth={isCompleted && editMode ? 2.5 : 2}
            color={editMode ? c.onAccent : c.textSub}
          />
        </Pressable>
        <Pressable
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Usuń trening"
          testID="workout-delete"
          onPress={onDelete}
          style={[styles.iconButton, { backgroundColor: c.surface2 }]}
        >
          <Icon name="bin" color={c.textMuted} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 16,
  },
  topLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minWidth: 0 },
  titles: { flex: 1, minWidth: 0 },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontFamily: pwaBarlow[800], fontSize: 20, lineHeight: 28, letterSpacing: -0.5 },
  date: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 18 },
  topRight: { flexDirection: "row", alignItems: "center", gap: 6 },
});
