import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fmtTimer } from "@/domain/formatters";
import type { Workout } from "@/domain/types";
import { tabularNums, useTheme } from "@/theme";
import { BarLabel, barStyles, tourTarget } from "@/ui";
import { useWorkoutElapsed } from "./queries";

/** Centre slot of the bottom bar while a workout runs: the timer and "Wróć" (#248), the same function as the workout screen (D-16). */
export function ContinuePill({ workout }: { workout: Workout }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const time = fmtTimer(useWorkoutElapsed(workout));
  return (
    <Pressable
      {...tourTarget("train")}
      accessibilityRole="button"
      accessibilityLabel="Wróć: kontynuuj trening"
      testID="bar-continue-workout"
      onPress={() => router.navigate({ pathname: "/workout/[id]", params: { id: workout.id } })}
      style={({ pressed }) => [barStyles.item, barStyles.center, { transform: [{ scale: pressed ? 0.95 : 1 }] }]}
    >
      <View style={[styles.pill, { width: time.length * CHAR_WIDTH + 26, backgroundColor: c.surface2, borderColor: c.a1 }]}>
        <Text testID="bar-timer" numberOfLines={1} allowFontScaling={false} style={[styles.timer, tabularNums, { color: c.a2 }]}>
          {time}
        </Text>
      </View>
      <BarLabel color={c.a2}>Wróć</BarLabel>
    </Pressable>
  );
}

/** Menlo 16 px. The pill is wider than its slot, and text inside a slot would be cut to the slot's width (#265). */
const CHAR_WIDTH = 9.7;

const styles = StyleSheet.create({
  pill: {
    height: 40,
    marginBottom: 2,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: [{ offsetX: 0, offsetY: 2, blurRadius: 10, color: "rgba(0,0,0,0.3)" }],
  },
  timer: { fontFamily: "Menlo", fontWeight: "700", fontSize: 16 },
});
