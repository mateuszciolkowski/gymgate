import { View } from "react-native";
import { StatsScreen } from "@/features/stats";
import { TrainingsSwitch } from "@/features/workouts/TrainingsSwitch";

/** Statystyki are the second view of the Treningi tab (ADR 057). */
export default function Stats() {
  return (
    <View style={{ flex: 1 }}>
      <TrainingsSwitch value="stats" />
      <StatsScreen />
    </View>
  );
}
