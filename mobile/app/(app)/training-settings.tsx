import { useLocalSearchParams } from "expo-router";
import { TrainingSettingsScreen, type SettingsPart } from "@/features/settings";

export default function TrainingSettings() {
  const { part = "hints" } = useLocalSearchParams<{ part?: SettingsPart }>();
  return <TrainingSettingsScreen part={part} />;
}
