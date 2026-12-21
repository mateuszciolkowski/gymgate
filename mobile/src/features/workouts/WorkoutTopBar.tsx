import { StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { fmtDate } from "@/domain/formatters";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import { Icon, IconButton } from "@/ui";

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
  const { theme, display } = useTheme();
  const c = theme.colors;
  return (
    <View style={styles.topBar}>
      <View style={styles.topLeft}>
        <IconButton
          label="Wróć"
          testID="workout-back"
          onPress={onBack}
        >
          <Icon name="chevronLeft" size={18} strokeWidth={2.5} color={c.textSub} />
        </IconButton>
        <View style={styles.titles}>
          <Text
            numberOfLines={2}
            accessibilityRole="header"
            style={[styles.title, display(800, true), { color: c.text }]}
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
          <IconButton
            label="Edytuj szczegóły treningu"
            testID="workout-details"
            onPress={() => onOpenDetails()}
          >
            <Icon name="calendar" size={15} color={c.textSub} />
          </IconButton>
        ) : null}
        <IconButton
          label={
            isCompleted
              ? editMode
                ? "Zakończ edycję ćwiczeń"
                : "Edytuj ćwiczenia"
              : "Edytuj szczegóły treningu"
          }
          testID="workout-edit"
          onPress={() => (isCompleted ? onToggleEditMode() : onOpenDetails())}
          variant={editMode ? "primary" : "secondary"}
        >
          <Icon
            name={isCompleted && editMode ? "check" : "pencil"}
            size={15}
            strokeWidth={isCompleted && editMode ? 2.5 : 2}
            color={editMode ? c.onAccent : c.textSub}
          />
        </IconButton>
        <IconButton
          label="Usuń trening"
          testID="workout-delete"
          onPress={onDelete}
        >
          <Icon name="bin" color={c.textMuted} />
        </IconButton>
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
  title: { fontFamily: pwaBarlow[800], fontSize: 20, lineHeight: 28, letterSpacing: -0.5 },
  date: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 18 },
  topRight: { flexDirection: "row", alignItems: "center", gap: 6 },
});
