import { useLocalSearchParams } from "expo-router";
import { PlanFormScreen } from "@/features/plans";

export default function PlanForm() {
  // `programId` + `programName` (ADR 070): "+ Dodaj dzień" on "Edytuj plan" opens the form as a new day of that plan.
  const { id, programId, programName } = useLocalSearchParams<{ id?: string; programId?: string; programName?: string }>();
  return <PlanFormScreen editId={id} newDayOf={programId && programName ? { programId, programName } : undefined} />;
}
