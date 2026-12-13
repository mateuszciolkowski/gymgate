import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fmtTimer } from "@/domain/formatters";
import type { Workout } from "@/domain/types";
import { tabularNums, useTheme } from "@/theme";
import { BarLabel, barStyles } from "@/ui";
import { useWorkoutElapsed } from "./queries";

/** Centre slot of the bottom bar while a workout runs: the timer and "Wróć" (#248), the same function as the workout screen (D-16). */
export function ContinuePill({ workout }: { workout: Workout }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const elapsed = useWorkoutElapsed(workout);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Wróć: kontynuuj trening"
      testID="bar-continue-workout"
      onPress={() => router.navigate({ pathname: "/workout/[id]", params: { id: workout.id } })}
      style={({ pressed }) => [barStyles.item, barStyles.center, { transform: [{ scale: pressed ? 0.95 : 1 }] }]}
    >
      <View style={[styles.pill, { backgroundColor: c.surface2, borderColor: c.a1 }]}>
        <Text testID="bar-timer" allowFontScaling={false} style={[styles.timer, tabularNums, { color: c.a2 }]}>
          {fmtTimer(elapsed)}
        </Text>
      </View>
      <BarLabel color={c.a2}>Wróć</BarLabel>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: { height: 34, paddingHorizontal: 8, borderRadius: 999, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  timer: { fontFamily: "Menlo", fontWeight: "700", fontSize: 14 },
});
