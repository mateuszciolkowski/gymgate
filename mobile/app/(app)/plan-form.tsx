import { useLocalSearchParams } from "expo-router";
import { PlanFormScreen } from "@/features/plans";

export default function PlanForm() {
  // `programName` (ADR 065): "+ Dzień" on a plan with days opens the form as its new day.
  const { id, programName } = useLocalSearchParams<{ id?: string; programName?: string }>();
  return <PlanFormScreen editId={id} programName={programName} />;
}
