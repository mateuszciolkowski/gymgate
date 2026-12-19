import { useLocalSearchParams } from "expo-router";
import { ExercisePickerSheet } from "@/features/exercises";

export default function ExercisePicker() {
  const { workoutId, planKey, alternativeFor, pairWith } = useLocalSearchParams<{ workoutId?: string; planKey?: string; alternativeFor?: string; pairWith?: string }>();
  return <ExercisePickerSheet workoutId={workoutId} planKey={planKey} alternativeFor={alternativeFor} pairWith={pairWith} />;
}
