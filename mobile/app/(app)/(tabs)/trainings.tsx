import { View } from "react-native";
import { TrainingsScreen } from "@/features/workouts";
import { TrainingsSwitch } from "@/features/workouts/TrainingsSwitch";

export default function Trainings() {
  return (
    <View style={{ flex: 1 }}>
      <TrainingsSwitch value="trainings" />
      <TrainingsScreen />
    </View>
  );
}
