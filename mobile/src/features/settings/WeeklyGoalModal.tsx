import { Pressable, StyleSheet, Text, View } from "react-native";
import { MAX_WEEKLY_GOAL } from "@/domain/weeklyStreak";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Modal } from "@/ui";

const GOALS = Array.from({ length: MAX_WEEKLY_GOAL }, (_, i) => i + 1);

/** "Cel tygodniowy" (#222, PWA WeeklyGoalModal): workouts a week needs to count toward the streak. */
export function WeeklyGoalModal({ goal, onSave, onClose }: { goal: number; onSave: (goal: number) => void; onClose: () => void }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Modal isOpen onClose={onClose} title="Cel tygodniowy" subtitle="Ile treningów w tygodniu liczy się do serii">
      <View style={styles.row} accessibilityLabel="Treningów w tygodniu">
        {GOALS.map((n) => (
          <Pressable
            key={n}
            testID={`weekly-goal-${n}`}
            accessibilityRole="button"
            accessibilityState={{ selected: goal === n }}
            onPress={() => onSave(n)}
            style={[styles.option, { backgroundColor: goal === n ? c.a1 : c.surface2 }]}
          >
            <Text style={[styles.text, { color: goal === n ? "#ffffff" : c.text }, tabularNums]}>{n}</Text>
          </Pressable>
        ))}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 6 },
  option: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  text: { fontFamily: fonts.dmSans[700], fontSize: 16 },
});
